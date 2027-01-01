package com.treadbay.backend.dto;

import com.treadbay.backend.model.Customer;
import com.treadbay.backend.model.Ticket;
import com.treadbay.backend.model.Vehicle;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

public record TicketResponse(Long id, int version, Long customerId, Long vehicleId, String car, String customerName,
    String phone, String service, BigDecimal price, String plate, Integer odoIn, Integer odoOut, String date,
    List<TagDto> tags, BigDecimal paid, List<ServiceCount> services) {

    public record ServiceCount(String name, int qty) {}

    public static TicketResponse from(Ticket t) {
        Customer customer = t.getCustomer();
        Vehicle vehicle = t.getVehicle();
        return new TicketResponse(t.getId(), t.getVersion(),
            customer == null ? null : customer.getId(),
            vehicle == null ? null : vehicle.getId(),
            vehicle == null ? "" : vehicle.describe(),
            customer == null ? null : customer.getName(),
            customer == null ? null : customer.getPhone(),
            t.getDescription(), t.getTotal(),
            vehicle == null ? null : vehicle.fullPlate(),
            t.getOdoIn(), t.getOdoOut(),
            LocalDate.ofInstant(t.getCreatedAt(), ZoneId.systemDefault()).toString(),
            t.getTags().stream().map(TagDto::from).toList(), t.paid(),
            t.getServices().stream().map(line -> new ServiceCount(line.name(), line.qty())).toList());
    }
}
