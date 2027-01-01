package com.treadbay.backend.dto;

import com.treadbay.backend.model.BoardColumn;
import com.treadbay.backend.model.BoardPlacement;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

/** The added columns in order, and the tickets in each one from top to bottom. Tickets left out are in Estimate. */
public record BoardDto(List<ColumnDto> columns, List<PlacementDto> placements) {

    public record ColumnDto(@NotBlank @Size(max = 36) String id, @NotBlank @Size(max = 30) String name) {
        public static ColumnDto from(BoardColumn column) {
            return new ColumnDto(column.getColumnId(), column.getName());
        }
    }

    public record PlacementDto(Long ticketId, String columnId) {
        public static PlacementDto from(BoardPlacement placement) {
            return new PlacementDto(placement.getTicketId(), placement.getColumnId());
        }
    }
}
