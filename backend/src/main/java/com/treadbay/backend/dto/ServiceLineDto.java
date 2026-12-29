package com.treadbay.backend.dto;

import com.treadbay.backend.model.ServiceLine;
import com.treadbay.backend.validation.ItemList;
import com.treadbay.backend.validation.PriceAdjustment;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record ServiceLineDto(
    @NotBlank @Size(max = 200) String name,
    @NotNull @DecimalMin("0") @Digits(integer = 6, fraction = 2) BigDecimal price,
    @ItemList @Size(max = 20000) String items,
    @PriceAdjustment @Size(max = 1000) String extra,
    @Min(1) @Max(99) Integer qty // 1 when left out
) {
    public static ServiceLineDto from(ServiceLine line) {
        return new ServiceLineDto(line.name(), line.price(), line.items(), line.extra(), line.qty());
    }

    /** Such as "Flat repair x2". */
    public String describe() {
        return qty == null || qty == 1 ? name : name + " x" + qty;
    }

    public ServiceLine toLine() {
        return new ServiceLine(name.trim(), price, items == null ? "[]" : items, extra == null ? "{}" : extra,
            qty == null ? 1 : qty);
    }
}
