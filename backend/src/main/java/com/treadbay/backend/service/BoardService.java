package com.treadbay.backend.service;

import com.treadbay.backend.dto.BoardDto;
import com.treadbay.backend.dto.BoardDto.ColumnDto;
import com.treadbay.backend.dto.BoardDto.PlacementDto;
import com.treadbay.backend.dto.MoveRequest;
import com.treadbay.backend.model.BoardColumn;
import com.treadbay.backend.model.BoardPlacement;
import com.treadbay.backend.model.Ticket;
import com.treadbay.backend.repository.BoardColumnRepository;
import com.treadbay.backend.repository.BoardPlacementRepository;
import com.treadbay.backend.repository.ShopRepository;
import com.treadbay.backend.repository.TicketRepository;
import java.security.Principal;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Every change says only what moved, so people with an older screen can't undo each other's moves. */
@Service
@Transactional
public class BoardService {

    private static final String ESTIMATE = "estimate";
    private static final String INVOICE = "invoice";
    private static final int MAX_COLUMNS = 50;

    private final BoardColumnRepository columns;
    private final BoardPlacementRepository placements;
    private final TicketRepository tickets;
    private final ShopRepository shops;
    private final ShopAccess access;

    public BoardService(BoardColumnRepository columns, BoardPlacementRepository placements, TicketRepository tickets,
            ShopRepository shops, ShopAccess access) {
        this.columns = columns;
        this.placements = placements;
        this.tickets = tickets;
        this.shops = shops;
        this.access = access;
    }

    @Transactional(readOnly = true)
    public BoardDto load(Long shopId, Principal principal) {
        access.requireMember(shopId, principal);
        return new BoardDto(
            columns.findByKeyShopIdOrderByPosition(shopId).stream().map(ColumnDto::from).toList(),
            placements.findByKeyShopIdOrderByPosition(shopId).stream().map(PlacementDto::from).toList());
    }

    public void moveTicket(Long shopId, Long ticketId, MoveRequest move, Principal principal) {
        startChange(shopId, principal);
        String columnId = move.columnId();
        if (!isBuiltIn(columnId)) requireColumn(shopId, columnId);
        Ticket ticket = tickets.findLockedByIdAndShopId(ticketId, shopId)
            .orElseThrow(() -> Errors.conflict("Someone else deleted this ticket."));
        if (columnId.equals(INVOICE) && !ticket.isFullyPaid() && !isInvoiced(shopId, ticketId)) {
            throw Errors.conflict("This ticket isn’t fully paid, so it can’t go to Invoice.");
        }
        List<Long> order = placements.findByKeyShopIdOrderByPosition(shopId).stream()
            .filter(placement -> placement.getColumnId().equals(columnId))
            .map(BoardPlacement::getTicketId).collect(Collectors.toCollection(ArrayList::new));
        if (columnId.equals(ESTIMATE)) order.addAll(tickets.findUnplacedIds(shopId));
        putBefore(order, ticketId, move.beforeId());
        for (int i = 0; i < order.size(); i++) placements.save(new BoardPlacement(shopId, order.get(i), columnId, i));
    }

    public void addColumn(Long shopId, ColumnDto column, Principal principal) {
        startChange(shopId, principal);
        List<BoardColumn> current = columns.findByKeyShopIdOrderByPosition(shopId);
        String name = column.name().trim();
        if (isBuiltIn(name.toLowerCase()) || isBuiltIn(column.id())
                || current.stream().anyMatch(c -> c.getName().equalsIgnoreCase(name) || c.getColumnId().equals(column.id()))) {
            throw Errors.conflict("You already have a column with that name.");
        }
        if (current.size() >= MAX_COLUMNS) throw Errors.conflict("A board can have at most " + MAX_COLUMNS + " columns.");
        List<BoardColumn> all = new ArrayList<>(current);
        all.add(new BoardColumn(shopId, column.id(), name, 0));
        saveOrder(shopId, all);
    }

    public void moveColumn(Long shopId, String columnId, String beforeId, Principal principal) {
        startChange(shopId, principal);
        requireColumn(shopId, columnId);
        List<BoardColumn> current = columns.findByKeyShopIdOrderByPosition(shopId);
        List<String> order = current.stream().map(BoardColumn::getColumnId).collect(Collectors.toCollection(ArrayList::new));
        putBefore(order, columnId, beforeId);
        saveOrder(shopId, order.stream()
            .map(id -> current.stream().filter(c -> c.getColumnId().equals(id)).findFirst().orElseThrow()).toList());
    }

    public void deleteColumn(Long shopId, String columnId, Principal principal) {
        startChange(shopId, principal);
        columns.findById(new BoardColumn.Key(shopId, columnId)).ifPresent(column -> {
            List<BoardPlacement> inside = placements.findByKeyShopIdOrderByPosition(shopId).stream()
                .filter(placement -> placement.getColumnId().equals(columnId)).toList();
            // a column that still holds tickets can never be deleted
            if (tickets.existsByShopIdAndIdIn(shopId, inside.stream().map(BoardPlacement::getTicketId).toList())) {
                throw Errors.conflict("Move the tickets out of “" + column.getName() + "” before deleting it.");
            }
            placements.deleteAll(inside);
            columns.delete(column);
        });
    }

    public boolean isInvoiced(Long shopId, Long ticketId) {
        return placements.existsByKeyShopIdAndKeyTicketIdAndColumnId(shopId, ticketId, INVOICE);
    }

    public void removeTicket(Long shopId, Long ticketId) {
        placements.deleteByKeyShopIdAndKeyTicketId(shopId, ticketId);
    }

    // board changes in a shop wait for each other, so two at once can't mix up the order
    private void startChange(Long shopId, Principal principal) {
        access.requireMember(shopId, principal);
        shops.findLocked(shopId);
    }

    private boolean isBuiltIn(String columnId) {
        return columnId.equals(ESTIMATE) || columnId.equals(INVOICE);
    }

    private void requireColumn(Long shopId, String columnId) {
        if (!columns.existsById(new BoardColumn.Key(shopId, columnId))) {
            throw Errors.conflict("Someone else deleted that column.");
        }
    }

    private static <T> void putBefore(List<T> order, T item, T before) {
        order.remove(item);
        int index = order.indexOf(before);
        order.add(index < 0 ? order.size() : index, item);
    }

    private void saveOrder(Long shopId, List<BoardColumn> order) {
        for (int i = 0; i < order.size(); i++) {
            columns.save(new BoardColumn(shopId, order.get(i).getColumnId(), order.get(i).getName(), i));
        }
    }
}
