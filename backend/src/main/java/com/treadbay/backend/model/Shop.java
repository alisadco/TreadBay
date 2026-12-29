package com.treadbay.backend.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.DynamicUpdate;

@Entity
@DynamicUpdate // so saving one thing, such as the join code, never puts back an old value of another
@Table(name = "shops")
public class Shop {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;

    private String phone;

    @Column(name = "join_code")
    private String joinCode;

    @Enumerated(EnumType.STRING)
    @Column(name = "access_kind")
    private AccessKind accessKind = AccessKind.PERMANENT;

    @Column(name = "access_ends")
    private Instant accessEnds; // empty when permanent

    @Column(name = "turned_off")
    private boolean turnedOff;

    @Column(name = "last_used", insertable = false, updatable = false)
    private Instant lastUsed;

    @ElementCollection
    @CollectionTable(name = "shop_services", joinColumns = @JoinColumn(name = "shop_id"))
    @OrderColumn(name = "position")
    private List<CannedService> cannedServices = new ArrayList<>();

    public Long getId() { return id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getJoinCode() { return joinCode; }
    public void setJoinCode(String joinCode) { this.joinCode = joinCode; }
    public AccessKind getAccessKind() { return accessKind; }
    public Instant getAccessEnds() { return accessEnds; }
    public boolean isTurnedOff() { return turnedOff; }
    public void setTurnedOff(boolean turnedOff) { this.turnedOff = turnedOff; }
    public Instant getLastUsed() { return lastUsed; }

    /** Also turns the shop back on. */
    public void giveAccess(AccessKind kind, Instant ends) {
        this.accessKind = kind;
        this.accessEnds = ends;
        this.turnedOff = false;
    }

    /** The shop keeps working after this, with a notice on the screen. Only turning it off stops it. */
    public boolean isExpired() {
        return accessEnds != null && !Instant.now().isBefore(accessEnds);
    }

    public List<CannedService> getCannedServices() { return cannedServices; }
}
