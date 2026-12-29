package com.treadbay.backend.model;

import jakarta.persistence.*;
import java.time.Instant;

/** Lets someone open one shop, or keep one open for longer. */
@Entity
@Table(name = "registration_codes")
public class RegistrationCode {

    public enum Status { UNUSED, USED, EXPIRED, CANCELLED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String code;

    @Enumerated(EnumType.STRING)
    private AccessKind kind;

    @Column(name = "trial_days")
    private Integer trialDays; // counted from when the code is used

    @Column(name = "access_ends")
    private Instant accessEnds;

    @Column(name = "made_for")
    private String madeFor;

    @Column(name = "use_by")
    private Instant useBy;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "used_at")
    private Instant usedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "used_by_shop")
    private Shop usedByShop;

    protected RegistrationCode() {}

    public RegistrationCode(String code, AccessKind kind, Integer trialDays, Instant accessEnds, String madeFor, Instant useBy) {
        this.code = code;
        this.kind = kind;
        this.trialDays = kind == AccessKind.TRIAL ? trialDays : null;
        this.accessEnds = kind == AccessKind.UNTIL ? accessEnds : null;
        this.madeFor = madeFor;
        this.useBy = useBy;
    }

    public Status getStatus() {
        if (usedAt != null) return Status.USED;
        if (cancelledAt != null) return Status.CANCELLED;
        return isPast(useBy) || isPast(accessEnds) ? Status.EXPIRED : Status.UNUSED;
    }

    private static boolean isPast(Instant time) {
        return time != null && !Instant.now().isBefore(time);
    }

    public void cancel() { this.cancelledAt = Instant.now(); }

    public void use(Shop shop) {
        this.usedAt = Instant.now();
        this.usedByShop = shop;
    }

    public Long getId() { return id; }
    public String getCode() { return code; }
    public AccessKind getKind() { return kind; }
    public Integer getTrialDays() { return trialDays; }
    public Instant getAccessEnds() { return accessEnds; }
    public String getMadeFor() { return madeFor; }
    public Instant getUseBy() { return useBy; }
    public Instant getUsedAt() { return usedAt; }
    public Shop getUsedByShop() { return usedByShop; }
}
