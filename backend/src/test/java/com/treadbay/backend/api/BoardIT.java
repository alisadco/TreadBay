package com.treadbay.backend.api;

import static org.junit.jupiter.api.Assertions.*;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;

class BoardIT extends ApiTest {

    private void moveAbove(int status, long ticket, String column, long before) throws Exception {
        send(status, shop + "/board/tickets/" + ticket + "/move", Map.of("columnId", column, "beforeId", before));
    }

    private void deleteColumn(int status, String id) throws Exception {
        send(status, shop + "/board/columns/" + id + "/delete");
    }

    private List<String> columns() throws Exception {
        return read(200, shop + "/board").get("columns").valueStream().map(c -> c.get("id").stringValue()).toList();
    }

    private List<Long> tickets(String column) throws Exception {
        return read(200, shop + "/board").get("placements").valueStream()
            .filter(p -> p.get("columnId").stringValue().equals(column)).map(p -> p.get("ticketId").asLong()).toList();
    }

    @Test
    void aMoveChangesOnlyThatTicket() throws Exception {
        long one = addTicket();
        long two = addTicket();
        addColumn(204, "a");
        move(204, one, "a");
        move(204, two, "a"); // from a screen that still had the first ticket in Estimate
        assertEquals(List.of(one, two), tickets("a"));
        moveAbove(204, two, "a", one);
        assertEquals(List.of(two, one), tickets("a"));
        moveAbove(204, two, "a", two); // above itself is nowhere, so it goes to the bottom
        assertEquals(List.of(one, two), tickets("a"));
    }

    @Test
    void ticketsNobodyMovedKeepTheirPlaceInEstimate() throws Exception {
        long one = addTicket();
        long two = addTicket();
        long three = addTicket();
        moveAbove(204, three, "estimate", two);
        assertEquals(List.of(one, three, two), tickets("estimate"));
        long four = addTicket();
        move(204, one, "estimate");
        assertEquals(List.of(three, two, four, one), tickets("estimate"));
    }

    @Test
    void aTicketGoesToTheBottomWhenItsNeighborHasLeft() throws Exception {
        long one = addTicket();
        long two = addTicket();
        long three = addTicket();
        addColumn(204, "a");
        move(204, one, "a");
        moveAbove(204, two, "a", three); // never was in this column
        assertEquals(List.of(one, two), tickets("a"));
    }

    @Test
    void refusesMovesToOrOfThingsThatAreGone() throws Exception {
        long id = addTicket();
        assertEquals("Someone else deleted that column.", move(409, id, "gone").get("message").stringValue());
        assertEquals("Someone else deleted this ticket.", move(409, 999999, "estimate").get("message").stringValue());
        send(400, shop + "/board/tickets/" + id + "/move", Map.of());
        as(register(), () -> move(404, id, "estimate"));
    }

    @Test
    void addsAndReordersColumns() throws Exception {
        for (String id : List.of("a", "b", "c")) addColumn(204, id);
        send(204, shop + "/board/columns/c/move", Map.of("beforeId", "a"));
        assertEquals(List.of("c", "a", "b"), columns());
        send(204, shop + "/board/columns/c/move", Map.of());
        assertEquals(List.of("a", "b", "c"), columns());
        send(409, shop + "/board/columns/gone/move", Map.of());

        addColumn(409, "a");
        send(409, shop + "/board/columns", Map.of("id", "d", "name", " column A "));
        send(409, shop + "/board/columns", Map.of("id", "d", "name", "Invoice"));
        send(409, shop + "/board/columns", Map.of("id", "invoice", "name", "Other"));
        send(400, shop + "/board/columns", Map.of("id", "d", "name", " "));
        for (int i = 3; i < 50; i++) addColumn(204, "n" + i);
        addColumn(409, "toomany");
    }

    @Test
    void columnsWithTicketsCanNotBeDeleted() throws Exception {
        long id = addTicket();
        addColumn(204, "a");
        move(204, id, "a");
        deleteColumn(409, "a");
        move(204, id, "estimate");
        deleteColumn(204, "a");
        deleteColumn(204, "a"); // already gone
        assertEquals(List.of(), columns());
        assertEquals(List.of(id), tickets("estimate"));
    }

    @Test
    void movesAtTheSameTimeAllCount() throws Exception {
        addColumn(204, "a");
        List<Long> ids = new ArrayList<>();
        for (int i = 0; i < 8; i++) ids.add(addTicket());
        try (var people = Executors.newFixedThreadPool(8)) {
            var moves = people.invokeAll(ids.stream().map(id -> (Callable<Object>) () -> move(204, id, "a")).toList());
            for (var move : moves) move.get();
        }
        assertEquals(ids, tickets("a").stream().sorted().toList());
    }
}
