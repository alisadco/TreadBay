package com.treadbay.backend.repository;

import com.treadbay.backend.model.ShopNote;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ShopNoteRepository extends JpaRepository<ShopNote, Long> {
    List<ShopNote> findByShopIdOrderByIdDesc(Long shopId);

    Optional<ShopNote> findByIdAndShopId(Long id, Long shopId);

    /** The newest note the admin wrote about each shop that has one. */
    @Query("select n from ShopNote n where n.id in (select max(m.id) from ShopNote m where m.automatic = false group by m.shopId)")
    List<ShopNote> findLatest();
}
