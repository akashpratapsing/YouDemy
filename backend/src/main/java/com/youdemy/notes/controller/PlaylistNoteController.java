package com.youdemy.notes.controller;

import com.youdemy.common.ApiResponse;
import com.youdemy.common.PagedResponse;
import com.youdemy.notes.dto.CreateNoteRequest;
import com.youdemy.notes.dto.CreatePlaylistNoteRequest;
import com.youdemy.notes.dto.NoteDto;
import com.youdemy.notes.dto.NoteSummaryDto;
import com.youdemy.notes.dto.ReorderNotesRequest;
import com.youdemy.notes.entity.NoteSourceType;
import com.youdemy.notes.service.NoteService;
import com.youdemy.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/playlists/{playlistId}/notes")
@RequiredArgsConstructor
public class PlaylistNoteController {

    private final NoteService noteService;
    private final UserService userService;

    @GetMapping
    public ApiResponse<PagedResponse<NoteSummaryDto>> list(
            @PathVariable UUID playlistId,
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "position_asc") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        Page<NoteSummaryDto> result = noteService.listPlaylistNotes(
                userService.currentUserId(), playlistId, q, sort, page, size);
        return ApiResponse.ok(PagedResponse.of(
                result.getContent(), result.getNumber(), result.getSize(), result.getTotalElements()));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<NoteDto>> create(
            @PathVariable UUID playlistId,
            @Valid @RequestBody CreatePlaylistNoteRequest request) {
        CreateNoteRequest scoped = new CreateNoteRequest(
                request.title(),
                request.content(),
                NoteSourceType.PLAYLIST,
                null,
                playlistId,
                null);
        NoteDto created = noteService.createNote(userService.currentUserId(), scoped);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(created, "Playlist note created."));
    }

    @PutMapping("/reorder")
    public ApiResponse<Void> reorder(@PathVariable UUID playlistId, @Valid @RequestBody ReorderNotesRequest request) {
        noteService.reorderPlaylistNotes(userService.currentUserId(), playlistId, request);
        return ApiResponse.ok(null, "Notes reordered.");
    }
}


