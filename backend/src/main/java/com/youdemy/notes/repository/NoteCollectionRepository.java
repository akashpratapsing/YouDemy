package com.youdemy.notes.repository;

import com.youdemy.notes.entity.NoteCollectionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface NoteCollectionRepository extends JpaRepository<NoteCollectionEntity, UUID> {

    Optional<NoteCollectionEntity> findByIdAndUserId(UUID id, UUID userId);

    Optional<NoteCollectionEntity> findByUserIdAndPlaylistId(UUID userId, UUID playlistId);

    @Query("""
            select c from NoteCollectionEntity c
            where c.user.id = :userId
              and ((:parentId is null and c.parent is null) or c.parent.id = :parentId)
            order by lower(c.name), c.createdAt
            """)
    List<NoteCollectionEntity> findChildren(@Param("userId") UUID userId, @Param("parentId") UUID parentId);

    @Query("""
            select count(c) > 0 from NoteCollectionEntity c
            where c.user.id = :userId
              and lower(c.name) = lower(:name)
              and ((:parentId is null and c.parent is null) or c.parent.id = :parentId)
              and (:excludeId is null or c.id <> :excludeId)
            """)
    boolean existsSiblingName(@Param("userId") UUID userId,
                              @Param("parentId") UUID parentId,
                              @Param("name") String name,
                              @Param("excludeId") UUID excludeId);

    @Query("""
            select c from NoteCollectionEntity c
            left join fetch c.parent
            where c.user.id = :userId
            order by lower(c.name), c.createdAt
            """)
    List<NoteCollectionEntity> findAllForUser(@Param("userId") UUID userId);
}
