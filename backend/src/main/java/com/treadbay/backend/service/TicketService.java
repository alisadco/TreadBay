package com.treadbay.backend.service;

import com.treadbay.backend.dto.ServiceLineDto;
import com.treadbay.backend.dto.TagDto;
import com.treadbay.backend.dto.TicketResponse;
import com.treadbay.backend.dto.TicketUpdateRequest;
import com.treadbay.backend.model.Customer;
import com.treadbay.backend.model.Ticket;
import com.treadbay.backend.model.Vehicle;
import com.treadbay.backend.repository.CustomerRepository;
import com.treadbay.backend.repository.SearchFilters;
import com.treadbay.backend.repository.ShopRepository;
import com.treadbay.backend.repository.TicketRepository;
import com.treadbay.backend.repository.VehicleRepository;
import java.math.BigDecimal;
import java.security.Principal;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class TicketService {

    private static final int MAX_DESCRIPTION = 1000;
    private static final int MAX_TAGS = 10;

    private final TicketRepository tickets;
    private final CustomerRepository customers;
    private final VehicleRepository vehicles;
    private final ShopRepository shops;
    private final BoardService board;
    private final ShopAccess access;

    public TicketService(TicketRepository tickets, CustomerRepository customers, VehicleRepository vehicles,
            ShopRepository shops, BoardService board, ShopAccess access) {
        this.tickets = tickets;
        this.customers = customers;
        this.vehicles = vehicles;
        this.shops = shops;
        this.board = board;
        this.access = access;
    }

    public List<TicketResponse> list(Long shopId, Long customerId, Long vehicleId, Principal principal) {
        access.requireMember(shopId, principal);
        return tickets.findAll(SearchFilters.tickets(shopId, customerId, vehicleId), Sort.by("id"))
            .stream().map(TicketResponse::from).toList();
    }

    public TicketResponse get(Long shopId, Long ticketId, Principal principal) {
        access.requireMember(shopId, principal);
        return tickets.findByIdAndShopId(ticketId, shopId).map(TicketResponse::from).orElseThrow(Errors::notFound);
    }

    public Long create(Long shopId, Principal principal) {
        access.requireMember(shopId, principal);
        Ticket ticket = new Ticket();
        ticket.setShop(shops.getReferenceById(shopId));
        return tickets.save(ticket).getId();
    }

    /** Returns the new version, which the next save has to start from. */
    public int update(Long shopId, Long ticketId, TicketUpdateRequest request, Principal principal) {
        access.requireMember(shopId, principal);
        Ticket ticket = tickets.findLockedByIdAndShopId(ticketId, shopId).orElseThrow(Errors::badRequest);
        if (request.version() != ticket.getVersion()) {
            throw Errors.outdated("Someone else changed this ticket. Load the latest version, then make your change again.");
        }
        Customer customer = findCustomer(shopId, request.customerId());
        Vehicle vehicle = findVehicle(shopId, request.vehicleId());
        if (vehicle != null && !mayUseCar(ticket, customer, vehicle)) throw Errors.badRequest();
        BigDecimal total = request.total();
        // an invoiced ticket can't grow past what has been paid
        if (total.compareTo(ticket.getTotal()) > 0 && total.compareTo(ticket.paid()) > 0
                && board.isInvoiced(shopId, ticketId)) {
            throw Errors.conflict("This ticket is in Invoice, so it can’t cost more than what was paid.");
        }
        String names = request.serviceNames();
        ticket.setCustomer(customer);
        ticket.setVehicle(vehicle);
        ticket.setDescription(names.substring(0, Math.min(names.length(), MAX_DESCRIPTION)));
        ticket.setTotal(total);
        ticket.setOdoIn(request.odoIn());
        ticket.setOdoOut(request.odoOut());
        ticket.replaceServices(request.services().stream().map(ServiceLineDto::toLine).toList());
        return ticket.nextVersion();
    }

    // tags are added and removed one at a time, so they never collide with other changes to the ticket
    public void addTag(Long shopId, Long ticketId, TagDto tag, Principal principal) {
        Ticket ticket = lock(shopId, ticketId, principal);
        ticket.addTag(tag.toTag());
        if (ticket.getTags().size() > MAX_TAGS) throw Errors.conflict("A ticket can have at most " + MAX_TAGS + " tags.");
    }

    public void removeTag(Long shopId, Long ticketId, TagDto tag, Principal principal) {
        lock(shopId, ticketId, principal).removeTag(tag.toTag());
    }

    public List<ServiceLineDto> services(Long shopId, Long ticketId, Principal principal) {
        access.requireMember(shopId, principal);
        return tickets.findByIdAndShopId(ticketId, shopId)
            .map(ticket -> ticket.getServices().stream().map(ServiceLineDto::from).toList())
            .orElse(List.of());
    }

    public void delete(Long shopId, Long ticketId, Principal principal) {
        access.requireManager(shopId, principal);
        tickets.findLockedByIdAndShopId(ticketId, shopId).ifPresent(ticket -> {
            // money records must be removed on purpose before a ticket can be deleted
            if (!ticket.getPayments().isEmpty()) {
                throw Errors.conflict(board.isInvoiced(shopId, ticketId)
                    ? "This ticket has payments. Move it out of Invoice and remove them, then delete it."
                    : "This ticket has payments. Remove them first, then delete it.");
            }
            tickets.delete(ticket);
        });
        board.removeTicket(shopId, ticketId);
    }

    private Ticket lock(Long shopId, Long ticketId, Principal principal) {
        access.requireMember(shopId, principal);
        return tickets.findLockedByIdAndShopId(ticketId, shopId).orElseThrow(Errors::notFound);
    }

    private Customer findCustomer(Long shopId, Long customerId) {
        if (customerId == null) return null;
        return customers.findByIdAndShopId(customerId, shopId).orElseThrow(Errors::badRequest);
    }

    private Vehicle findVehicle(Long shopId, Long vehicleId) {
        if (vehicleId == null) return null;
        return vehicles.findByIdAndShopId(vehicleId, shopId).orElseThrow(Errors::badRequest);
    }

    // the car must belong to the customer, unless the ticket already had this pair (the car may have been sold since)
    private boolean mayUseCar(Ticket ticket, Customer customer, Vehicle vehicle) {
        if (customer == null) return false;
        boolean unchanged = ticket.getCustomer() != null && ticket.getVehicle() != null
            && ticket.getCustomer().getId().equals(customer.getId())
            && ticket.getVehicle().getId().equals(vehicle.getId());
        return unchanged || vehicles.existsByIdAndOwnersId(vehicle.getId(), customer.getId());
    }
}
