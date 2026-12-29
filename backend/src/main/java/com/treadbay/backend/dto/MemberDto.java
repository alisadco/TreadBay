package com.treadbay.backend.dto;

import com.treadbay.backend.model.Membership;
import com.treadbay.backend.model.Role;

public record MemberDto(Long id, String name, String email, Role role) {
    public static MemberDto from(Membership m) {
        return new MemberDto(m.getUser().getId(), m.getUser().getFullName(), m.getUser().getEmail(), m.getRole());
    }
}
