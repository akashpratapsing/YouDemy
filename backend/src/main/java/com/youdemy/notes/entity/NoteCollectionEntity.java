package com.youdemy.notes.entity;

import com.youdemy.common.BaseEntity;
import com.youdemy.playlist.entity.PlaylistEntity;
import com.youdemy.user.entity.UserEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.LastModifiedDate;

import java.time.Instant;
import java.util.UUID;

/**
 * A user-owned organizational folder for notes. Collections are independent of
 * note provenance (video / playlist / standalone) and playlist-scoped ordering.
 * An optional playlist link marks the auto-created collection for an imported
 * playlist; name_customized records that the user chose its current name.
 */
@Entity
@Table(name = "note_collections")
@Getter
@Setter
@NoArgsConstructor
public class NoteCollectionEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private NoteCollectionEntity parent;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    /** Auto-associated playlist (one per user/playlist); null for manual collections. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "playlist_id")
    private PlaylistEntity playlist;

    @Column(name = "name_customized", nullable = false)
    private boolean nameCustomized;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
