package com.youdemy.notes.controller;

import com.youdemy.common.ApiResponse;
import com.youdemy.common.PagedResponse;
import com.youdemy.notes.dto.CreateNoteCollectionRequest;
import com.youdemy.notes.dto.MoveNoteCollectionRequest;
import com.youdemy.notes.dto.NoteCollectionDto;
import com.youdemy.notes.dto.NoteSummaryDto;
import com.youdemy.notes.dto.RenameNoteCollectionRequest;
import com.youdemy.notes.service.NoteCollectionService;
import com.youdemy.notes.service.NoteService;
import com.youdemy.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/note-collections")
@RequiredArgsConstructor
public class NoteCollectionController {

    private final NoteCollectionService collectionService;
    private final NoteService noteService;
    private final UserService userService;

    @GetMapping
    public ApiResponse<List<NoteCollectionDto>> list() {
        return ApiResponse.ok(collectionService.listCollections(userService.currentUserId()));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<NoteCollectionDto>> create(
            @Valid @RequestBody CreateNoteCollectionRequest request) {
        NoteCollectionDto created = collectionService.createCollection(userService.currentUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(created, "Collection created."));
    }

    @PutMapping("/{collectionId}")
    public ApiResponse<NoteCollectionDto> rename(@PathVariable UUID collectionId,
                                                 @Valid @RequestBody RenameNoteCollectionRequest request) {
        return ApiResponse.ok(
                collectionService.renameCollection(userService.currentUserId(), collectionId, request),
                "Collection renamed.");
    }

    @PatchMapping("/{collectionId}/parent")
    public ApiResponse<NoteCollectionDto> move(@PathVariable UUID collectionId,
                                               @Valid @RequestBody MoveNoteCollectionRequest request) {
        return ApiResponse.ok(
                collectionService.moveCollection(userService.currentUserId(), collectionId, request),
                request.parentId() == null ? "Collection moved to root." : "Collection moved.");
    }

    @DeleteMapping("/{collectionId}")
    public ApiResponse<Void> delete(@PathVariable UUID collectionId) {
        collectionService.deleteCollection(userService.currentUserId(), collectionId);
        return ApiResponse.ok(null, "Collection deleted. Notes were kept.");
    }

    @GetMapping("/unorganized/notes")
    public ApiResponse<PagedResponse<NoteSummaryDto>> unorganizedNotes(
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "updated_desc") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ApiResponse.ok(toPagedResponse(
                noteService.listUnorganizedNotes(userService.currentUserId(), q, sort, page, size)));
    }

    @GetMapping("/{collectionId}/notes")
    public ApiResponse<PagedResponse<NoteSummaryDto>> notes(
            @PathVariable UUID collectionId,
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "updated_desc") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ApiResponse.ok(toPagedResponse(
                noteService.listCollectionNotes(userService.currentUserId(), collectionId, q, sort, page, size)));
    }

    private PagedResponse<NoteSummaryDto> toPagedResponse(Page<NoteSummaryDto> page) {
        return PagedResponse.of(page.getContent(), page.getNumber(), page.getSize(), page.getTotalElements());
    }
}
