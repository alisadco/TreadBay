package com.treadbay.backend.model;

import jakarta.persistence.*;

/** One person in one shop. */
@Entity
@Table(name = "user_shops")
public class Membership {

    @Embeddable
    public record Key(@Column(name = "user_id") Long userId, @Column(name = "shop_id") Long shopId) {}

    @EmbeddedId
    private Key key;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", insertable = false, updatable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "shop_id", insertable = false, updatable = false)
    private Shop shop;

    @Enumerated(EnumType.STRING)
    private Role role;

    protected Membership() {}

    public Membership(User user, Shop shop, Role role) {
        this.key = new Key(user.getId(), shop.getId());
        this.user = user;
        this.shop = shop;
        this.role = role;
    }

    public User getUser() { return user; }
    public Shop getShop() { return shop; }
    public Role getRole() { return role; }
    public void setRole(Role role) { this.role = role; }

    public boolean isFor(User person) {
        return key.userId().equals(person.getId());
    }
}
