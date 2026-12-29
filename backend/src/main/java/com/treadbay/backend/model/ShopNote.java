package com.treadbay.backend.model;

import jakarta.persistence.*;
import java.time.Instant;

/** The site admin's own note about a shop, or an automatic record of a change to its access. */
@Entity
@Table(name = "shop_notes")
public class ShopNote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "shop_id")
    private Long shopId;

    private String body;

    private boolean automatic;

    @Column(name = "created_at", insertable = false, updatable = false)
    private Instant createdAt;

    protected ShopNote() {}

    public ShopNote(Long shopId, String body, boolean automatic) {
        this.shopId = shopId;
        this.body = body;
        this.automatic = automatic;
    }

    public Long getId() { return id; }
    public Long getShopId() { return shopId; }
    public String getBody() { return body; }
    public boolean isAutomatic() { return automatic; }
    public Instant getCreatedAt() { return createdAt; }
}
