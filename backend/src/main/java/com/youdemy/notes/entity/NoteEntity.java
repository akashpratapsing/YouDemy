package com.youdemy.notes.entity;

import com.youdemy.common.BaseEntity;
import com.youdemy.playlist.entity.PlaylistEntity;
import com.youdemy.user.entity.UserEntity;
import com.youdemy.video.entity.VideoEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.LastModifiedDate;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notes")
@Getter
@Setter
@NoArgsConstructor
public class NoteEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;

    /** Live source video link. Null for standalone notes or when the source video was deleted. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "video_id")
    private VideoEntity video;

    /** Live source playlist link. Nullable for standalone notes or deleted sources. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "source_playlist_id")
    private PlaylistEntity sourcePlaylist;

    /** Optional user-owned organizational collection. Independent of note source. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "collection_id")
    private NoteCollectionEntity collection;

    @Enumerated(EnumType.STRING)
    @Column(name = "source_type", nullable = false, length = 20)
    private NoteSourceType sourceType = NoteSourceType.STANDALONE;

    @Column(name = "title", nullable = false, length = 255)
    private String title = "";

    /** Structured editor JSON (TipTap/ProseMirror). */
    @Column(name = "content", nullable = false, columnDefinition = "text")
    private String content = "";

    /** Tracks whether content contains legacy HTML or structured JSON. */
    @Column(name = "content_format", nullable = false, length = 20)
    private String contentFormat = "JSON";

    @Column(name = "source_playlist_title", length = 512)
    private String sourcePlaylistTitle;

    @Column(name = "source_video_title", length = 512)
    private String sourceVideoTitle;

    /** Playlist-scoped ordering. Null for standalone notes. */
    @Column(name = "position")
    private Integer position;

    /** Optimistic lock used to reject stale debounced autosaves. */
    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}

