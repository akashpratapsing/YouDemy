package com.youdemy.notes.repository;

import com.youdemy.notes.entity.NoteEntity;
import com.youdemy.notes.entity.NoteSourceType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface NoteRepository extends JpaRepository<NoteEntity, UUID> {

    Optional<NoteEntity> findByIdAndUserId(UUID id, UUID userId);

    Optional<NoteEntity> findByUserIdAndVideoId(UUID userId, UUID videoId);

    @Query("""
            select n from NoteEntity n
            left join fetch n.video v
            left join fetch v.playlist p
            left join fetch n.sourcePlaylist sp
            where n.id = :id and n.user.id = :userId
            """)
    Optional<NoteEntity> findDetailByIdAndUserId(@Param("id") UUID id, @Param("userId") UUID userId);

    @Query("""
            select n from NoteEntity n
            left join fetch n.video v
            left join fetch v.playlist p
            left join fetch n.sourcePlaylist sp
            where n.user.id = :userId and n.video.id = :videoId
            """)
    Optional<NoteEntity> findDetailByUserIdAndVideoId(@Param("userId") UUID userId, @Param("videoId") UUID videoId);

    @Query("""
            select n from NoteEntity n
            left join n.video v
            left join v.playlist p
            where n.user.id = :userId
              and (:sourceType is null or n.sourceType = :sourceType)
              and (
                :q is null or :q = '' or
                lower(n.title) like lower(concat('%', :q, '%')) or
                lower(n.content) like lower(concat('%', :q, '%')) or
                lower(coalesce(n.sourceVideoTitle, '')) like lower(concat('%', :q, '%')) or
                lower(coalesce(n.sourcePlaylistTitle, '')) like lower(concat('%', :q, '%'))
              )
            """)
    Page<NoteEntity> search(@Param("userId") UUID userId,
                            @Param("sourceType") NoteSourceType sourceType,
                            @Param("q") String q,
                            Pageable pageable);

    @Query("""
            select distinct n from NoteEntity n
            left join n.video v
            left join n.sourcePlaylist sp
            where n.user.id = :userId
              and (v.playlist.id = :playlistId or sp.id = :playlistId)
            """)
    List<NoteEntity> findByUserIdAndPlaylistId(@Param("userId") UUID userId, @Param("playlistId") UUID playlistId);

    @Query("""
            select coalesce(max(n.position), -1) from NoteEntity n
            where n.user.id = :userId and n.sourcePlaylist.id = :playlistId
            """)
    int findMaxPosition(@Param("userId") UUID userId, @Param("playlistId") UUID playlistId);

    @Query("""
            select n from NoteEntity n
            where n.user.id = :userId and n.video.id = :videoId
            """)
    List<NoteEntity> findAllByUserIdAndVideoId(@Param("userId") UUID userId, @Param("videoId") UUID videoId);

    @Query("""
            select distinct n from NoteEntity n
            left join n.video v
            left join n.sourcePlaylist sp
            where n.user.id = :userId
              and (v.playlist.id = :playlistId or sp.id = :playlistId)
              and (
                :q is null or :q = '' or
                lower(n.title) like lower(concat('%', :q, '%')) or
                lower(n.content) like lower(concat('%', :q, '%')) or
                lower(coalesce(n.sourceVideoTitle, '')) like lower(concat('%', :q, '%')) or
                lower(coalesce(n.sourcePlaylistTitle, '')) like lower(concat('%', :q, '%'))
              )
            """)
    Page<NoteEntity> searchPlaylistNotes(@Param("userId") UUID userId,
                                         @Param("playlistId") UUID playlistId,
                                         @Param("q") String q,
                                         Pageable pageable);

    @Query("""
            select distinct n from NoteEntity n
            left join n.video v
            left join v.playlist p
            left join n.sourcePlaylist sp
            where n.user.id = :userId
              and (:sourceType is null or n.sourceType = :sourceType)
              and (
                :q is null or :q = '' or
                lower(n.title) like lower(concat('%', :q, '%')) or
                lower(n.content) like lower(concat('%', :q, '%')) or
                lower(coalesce(n.sourceVideoTitle, '')) like lower(concat('%', :q, '%')) or
                lower(coalesce(n.sourcePlaylistTitle, '')) like lower(concat('%', :q, '%'))
              )
            """)
    List<NoteEntity> searchAll(@Param("userId") UUID userId,
                               @Param("sourceType") NoteSourceType sourceType,
                               @Param("q") String q,
                               Sort sort);

    @Query("""
            select n from NoteEntity n
            where n.user.id = :userId
              and n.collection.id = :collectionId
              and (
                :q is null or :q = '' or
                lower(n.title) like lower(concat('%', :q, '%')) or
                lower(n.content) like lower(concat('%', :q, '%')) or
                lower(coalesce(n.sourceVideoTitle, '')) like lower(concat('%', :q, '%')) or
                lower(coalesce(n.sourcePlaylistTitle, '')) like lower(concat('%', :q, '%'))
              )
            """)
    Page<NoteEntity> searchByCollection(@Param("userId") UUID userId,
                                        @Param("collectionId") UUID collectionId,
                                        @Param("q") String q,
                                        Pageable pageable);

    @Query("""
            select n from NoteEntity n
            where n.user.id = :userId
              and n.collection is null
              and (
                :q is null or :q = '' or
                lower(n.title) like lower(concat('%', :q, '%')) or
                lower(n.content) like lower(concat('%', :q, '%')) or
                lower(coalesce(n.sourceVideoTitle, '')) like lower(concat('%', :q, '%')) or
                lower(coalesce(n.sourcePlaylistTitle, '')) like lower(concat('%', :q, '%'))
              )
            """)
    Page<NoteEntity> searchUnorganized(@Param("userId") UUID userId,
                                       @Param("q") String q,
                                       Pageable pageable);

    @Query("""
            select n.collection.id, count(n) from NoteEntity n
            where n.user.id = :userId and n.collection is not null
            group by n.collection.id
            """)
    List<Object[]> countNotesByCollection(@Param("userId") UUID userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update NoteEntity n
            set n.collection = null
            where n.user.id = :userId and n.collection.id = :collectionId
            """)
    int unassignNotesFromCollection(@Param("userId") UUID userId, @Param("collectionId") UUID collectionId);
}