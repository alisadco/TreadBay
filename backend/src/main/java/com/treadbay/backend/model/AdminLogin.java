package com.treadbay.backend.model;

import jakarta.persistence.*;

/** What the admin's authenticator app and this server share. */
@Entity
@Table(name = "admin_logins")
public class AdminLogin {

    @Id
    private String email;

    private String secret;

    @Column(name = "last_step")
    private long lastStep;

    public String getSecret() { return secret; }
    public long getLastStep() { return lastStep; }
    public void setLastStep(long lastStep) { this.lastStep = lastStep; }
}
