package com.treadbay.backend.repository;

import com.treadbay.backend.model.Membership;
import com.treadbay.backend.model.Role;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface MembershipRepository extends JpaRepository<Membership, Membership.Key> {

    @Query("select m.role from Membership m where m.key.shopId = :shopId and m.user.email = :email")
    Optional<Role> findRole(Long shopId, String email);

    @Query("select m from Membership m join fetch m.user u where m.key.shopId = :shopId order by lower(u.fullName), u.id")
    List<Membership> findShop(Long shopId);

    @Query("select m from Membership m join fetch m.shop s where m.key.userId = :userId order by s.id")
    List<Membership> findUser(Long userId);

    @Query("select m from Membership m join fetch m.user u order by lower(u.fullName), u.id")
    List<Membership> findEveryone();

    /** Everyone in the shop, held until the transaction ends, so two owners can't step down at once. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from Membership m where m.key.shopId = :shopId order by m.key.userId")
    List<Membership> findShopLocked(Long shopId);
}
