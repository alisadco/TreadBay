package com.treadbay.backend.model;

import jakarta.persistence.Embeddable;
import java.math.BigDecimal;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * One service on a ticket, done qty times. The price is for all of them and the items are for one.
 * Items (a list) and extra (an object) are JSON.
 */
@Embeddable
public record ServiceLine(String name, BigDecimal price,
    @JdbcTypeCode(SqlTypes.JSON) String items, @JdbcTypeCode(SqlTypes.JSON) String extra, int qty) {}
