package com.youdemy.whiteboard.repository;

import com.youdemy.whiteboard.entity.WhiteboardEntity;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WhiteboardRepository extends JpaRepository<WhiteboardEntity, UUID> {

    Optional<WhiteboardEntity> findByIdAndUserId(UUID id, UUID userId);

    List<WhiteboardEntity> findAllByUserId(UUID userId, Sort sort);

    @Query("""
            select w from WhiteboardEntity w
            where w.user.id = :userId
              and (:pattern = '' or lower(w.title) like :pattern escape '\\')
            """)
    List<WhiteboardEntity> searchByUserId(@Param("userId") UUID userId,
                                          @Param("pattern") String pattern,
                                          Sort sort);
}
