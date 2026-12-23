# YouDemy Hybrid Whiteboard
## Functional Requirements, System Architecture & Implementation Backlog

**Document Type:** Product & Technical Specification  
**Module:** Whiteboards  
**Product:** YouDemy  
**Version:** 1.0  
**Status:** Proposed — First Version  
**Scope:** Independent Whiteboard functionality

---

# 1. Overview

## 1.1 Purpose

The YouDemy Hybrid Whiteboard is an independent visual workspace that allows users to brainstorm ideas, draw freely, create diagrams, build mind maps, and organize information on an infinite canvas.

It combines the flexibility of freeform drawing tools like Excalidraw with structured diagramming and planning capabilities commonly found in tools like Eraser.io.

Users should be able to create multiple whiteboards, edit them, organize their content, and export their work.

## 1.2 Product Vision

Provide users with a single workspace where they can:

- Draw and sketch ideas freely.
- Create flowcharts and technical diagrams.
- Build mind maps.
- Organize ideas using sticky notes.
- Connect shapes and concepts.
- Create structured visual representations of ideas.
- Export their work in common formats.

The experience should be simple enough for brainstorming but capable enough for technical diagrams and planning.

## 1.3 Core Design Principle: Independence

Whiteboards must operate as a completely independent YouDemy module.

They must not depend on or be associated with:

- Playlists
- Videos
- Notes
- Note collections

A whiteboard must be usable without creating or importing any learning-related content.

The module may reuse existing YouDemy authentication, authorization, application layout, and infrastructure.

---

# 2. Scope

## 2.1 First-Version Scope

The first version includes:

1. Infinite canvas with pan and zoom.
2. Freehand drawing and eraser.
3. Shapes, lines and arrows.
4. Text and sticky notes.
5. Selection, multi-select and grouping.
6. Undo and redo.
7. Color, stroke and fill customization.
8. Structured diagram connectors.
9. Mind map creation.
10. Layers and alignment.
11. Autosave and board management.
12. PNG, SVG and PDF export.

## 2.2 Out of Scope

The following are deliberately excluded from version 1:

- Real-time multiplayer collaboration.
- Live cursors and presence.
- Comments and discussions.
- AI-generated diagrams.
- AI-assisted mind maps.
- Voice commands.
- Presentation mode.
- Public board sharing.
- Organization and team workspaces.
- External integrations.
- Importing content from playlists, videos or notes.
- Complex UML and ER diagram automation.

These can be considered for later releases.

---

# 3. Functional Requirements

## FR-01: Whiteboard Dashboard

The system must provide a dedicated Whiteboards section in the YouDemy application.

### Requirements

- Display all whiteboards owned by the authenticated user.
- Provide an option to create a new whiteboard.
- Display the whiteboard title.
- Display the last modified date.
- Display a thumbnail or preview when available.
- Allow users to open an existing whiteboard.
- Allow users to rename a whiteboard.
- Allow users to delete a whiteboard.
- Allow users to duplicate a whiteboard.
- Provide search functionality.
- Provide sorting by recently modified and creation date.
- Support grid and list views if practical.

### Acceptance Criteria

- A user can create and open multiple whiteboards.
- A user can only access their own whiteboards.
- Deleting a whiteboard must remove it from the user's dashboard.
- Duplicating a whiteboard must create an independent copy.
- Dashboard information must remain available after refreshing the page.

## FR-02: Whiteboard Creation and Management

### Requirements

- Every whiteboard must have a title.
- A default title should be assigned when creating a board.
- Users must be able to rename boards.
- Users must be able to delete boards.
- Users must be able to duplicate boards.
- Each board must have creation and modification timestamps.
- A board must belong to exactly one user.

### Acceptance Criteria

- A newly created board opens in the editor.
- Renaming a board updates its title.
- Duplicating a board copies its canvas content.
- Deleting a board does not affect any other board.
- Board ownership is enforced by the backend.

## FR-03: Infinite Canvas

The editor must provide an infinite-style workspace.

### Requirements

- Users can pan around the canvas.
- Users can zoom in and out.
- Users can use mouse-wheel or trackpad interactions for navigation.
- Users can zoom to fit all content.
- Users can reset the zoom.
- Users can work on a large canvas without fixed page boundaries.

### Acceptance Criteria

- Users can navigate across the workspace without reaching a fixed canvas edge.
- Zooming must not distort the relative positions of objects.
- Existing objects must remain in their correct positions after zooming and panning.

## FR-04: Freehand Drawing and Eraser

### Requirements

- Provide a freehand drawing tool.
- Allow users to draw using mouse, trackpad or supported touch input.
- Provide an eraser tool.
- Allow users to customize drawing color and stroke width.
- Drawing operations must be undoable and redoable.

### Acceptance Criteria

- Users can create freehand strokes.
- Users can erase drawing content.
- Erasing one object must not unintentionally remove unrelated objects.
- Drawing changes must be included in the saved board document.

## FR-05: Shapes, Lines and Arrows

### Requirements

Provide basic drawing elements:

- Rectangle
- Ellipse
- Diamond
- Line
- Arrow
- Freehand stroke

Users must be able to:

- Create shapes.
- Resize shapes.
- Move shapes.
- Rotate supported shapes.
- Customize border color.
- Customize fill color.
- Customize stroke width.
- Create arrows and lines between objects.

### Acceptance Criteria

- Shapes can be independently selected and modified.
- Lines and arrows can be repositioned.
- Shape styling must persist after saving and reopening the board.

## FR-06: Text and Sticky Notes

### Requirements

- Users can add text elements.
- Users can edit existing text.
- Users can resize text elements.
- Users can change text color and size.
- Users can create sticky notes.
- Sticky notes must support editable text.
- Sticky notes must support different background colors.
- Text and sticky notes must be movable and resizable.

### Acceptance Criteria

- Text and sticky notes can be selected independently.
- Editing text must not unexpectedly move other objects.
- Text and sticky note content must persist after reopening the board.

## FR-07: Selection, Multi-Selection and Grouping

### Requirements

- Users can select individual objects.
- Users can select multiple objects.
- Users can move selected objects together.
- Users can resize selected objects where supported.
- Users can group selected objects.
- Users can ungroup existing groups.
- Users can copy and paste selected objects.

### Acceptance Criteria

- Multi-selection must allow users to manipulate multiple objects together.
- Grouped objects must behave as a single unit during movement.
- Ungrouping must restore individual object selection.
- Copying objects must preserve their appearance and relevant properties.

## FR-08: Undo and Redo

### Requirements

The editor must support undo and redo for canvas operations.

Operations should include:

- Creating objects.
- Deleting objects.
- Moving objects.
- Resizing objects.
- Editing text.
- Changing styles.
- Grouping and ungrouping.
- Drawing and erasing.

### Acceptance Criteria

- Undo reverses the most recent supported operation.
- Redo reapplies an undone operation.
- New changes after undo must update the redo history correctly.
- Saving the board must not unexpectedly clear the user's current editing history.

## FR-09: Color, Stroke and Fill Customization

### Requirements

Users must be able to customize:

- Stroke color.
- Fill color.
- Stroke width.
- Background color where supported.
- Text color.
- Sticky note color.
- Line and arrow appearance.

The editor should provide a properties panel or contextual toolbar based on the selected object.

### Acceptance Criteria

- Style changes apply to the selected object or selection.
- Unsupported style properties must not be displayed as editable controls.
- Changes must persist after saving and reopening the board.

## FR-10: Structured Diagram Connectors

The editor must support structured connections between visual objects.

### Requirements

- Users can connect shapes using arrows and connectors.
- Connectors should attach to object boundaries or connection points where supported.
- Moving a connected object should preserve the relationship.
- Users can change connector direction.
- Users can change connector appearance.
- Users can create flowchart-style diagrams using shapes and connectors.

### Acceptance Criteria

- Connected shapes remain visually connected when objects move.
- Connectors should not become detached unexpectedly during normal editing.
- Connections must be saved and restored correctly.

**Version 1 limitation:** Advanced automatic routing, complex UML relationships and specialized diagram validation are not required.

## FR-11: Mind Map Creation

The editor must support creating mind maps using nodes and connections.

### Requirements

- Users can create a central topic.
- Users can add child nodes.
- Users can add nested child nodes.
- Users can connect nodes.
- Users can edit node text.
- Users can customize node appearance.
- Users can move nodes independently.
- Users can organize nodes into a hierarchy.

### Acceptance Criteria

- A user can create a basic hierarchical mind map.
- Parent-child relationships remain visually understandable.
- Moving a node must not unintentionally destroy its connections.
- Mind maps must be saved and restored with their hierarchy intact.

**Version 1 limitation:** Automatic layout and advanced expand/collapse behavior can be deferred if they significantly increase implementation complexity.

## FR-12: Layers and Alignment

### Requirements

- Users can change object stacking order.
- Users can bring objects forward.
- Users can send objects backward.
- Users can bring objects to the front.
- Users can send objects to the back.
- Users can align multiple objects.
- Users can distribute multiple objects evenly.
- Users can lock objects where supported.

### Acceptance Criteria

- Layer changes must be reflected immediately.
- Alignment operations must preserve the relative dimensions of objects.
- Locked objects must not be accidentally moved during normal selection and manipulation.

## FR-13: Autosave and Persistence

The system must automatically save whiteboard changes.

### Requirements

- Save changes periodically or after meaningful editing activity.
- Avoid sending a save request for every pointer movement.
- Display save status.
- Show whether the board is saving, saved or experiencing an error.
- Preserve unsaved changes during normal editor interactions.
- Load the most recently saved board when reopened.
- Handle temporary network failures.
- Prevent older save requests from overwriting newer document versions.

### Acceptance Criteria

- Changes are saved without requiring a manual save button.
- The editor provides visible save feedback.
- Reloading after a successful save restores the latest content.
- Failed saves must be communicated to the user.
- The system must not silently report a failed save as successful.

## FR-14: Export

Users must be able to export a whiteboard.

### Supported Formats

**PNG**
- Export the visible board content or complete board content.
- Preserve colors and visual appearance.
- Support a suitable resolution.

**SVG**
- Export supported vector elements.
- Preserve the visual structure as much as possible.

**PDF**
- Export the board as a PDF document.
- Include the complete board content.
- Fit content into an appropriate page layout.

### Acceptance Criteria

- Exported files must be downloadable.
- Export must not modify the original whiteboard.
- Export must not require the user to manually recreate the board.
- Empty boards should produce a sensible result or a clear validation message.

---

# 4. User Interface Requirements

## 4.1 Application Navigation

Add a dedicated navigation item:

**Whiteboards**

It must be independent of the existing learning-related navigation.

## 4.2 Whiteboard Dashboard

The dashboard should contain:

- Page title.
- Create Whiteboard action.
- Search field.
- Sort control.
- Grid/list view control.
- Whiteboard cards.
- Empty state for new users.

Each whiteboard card should display:

- Thumbnail or canvas preview.
- Whiteboard title.
- Last modified date.
- Context menu.

Context menu actions:

- Open
- Rename
- Duplicate
- Delete

## 4.3 Whiteboard Editor

The editor should use a full-screen or near-full-screen layout.

### Suggested Layout

**Top Toolbar**
- Back to Whiteboards.
- Editable board title.
- Undo.
- Redo.
- Zoom controls.
- Export.
- Save status.

**Left Toolbar**
- Select.
- Hand/pan.
- Freehand drawing.
- Eraser.
- Rectangle.
- Ellipse.
- Diamond.
- Line.
- Arrow.
- Text.
- Sticky note.
- Mind map node or creation action.

**Canvas**
- Infinite workspace.
- Objects and connectors.
- Zoom and pan.

**Properties Panel**
- Stroke color.
- Fill color.
- Stroke width.
- Text properties.
- Object properties.
- Layer controls.
- Alignment controls.

The properties panel may be contextual and should not occupy unnecessary space when nothing is selected.

---

# 5. Non-Functional Requirements

## NFR-01: Performance

- The editor should remain responsive during normal drawing and editing.
- Canvas updates should not trigger unnecessary React component re-renders.
- Autosave should be debounced or batched.
- Large documents should be handled without freezing the entire application.
- Export operations should not unnecessarily block the editor.

## NFR-02: Security

- All whiteboard APIs must require authentication.
- Users must only access their own whiteboards.
- Ownership must be verified on every read, update, duplicate and delete operation.
- The backend must not trust a user ID supplied by the frontend.
- Document payloads must be validated.
- Document size limits must be enforced.

## NFR-03: Reliability

- Autosave failures must be visible.
- The system should avoid data loss during normal editing.
- Concurrent or delayed save requests must not silently overwrite newer changes.
- Database migrations must use the existing Flyway process.

## NFR-04: Maintainability

- Whiteboard functionality must be isolated into its own frontend module.
- Backend whiteboard functionality must have its own controller, service, repository and domain model.
- Canvas-engine-specific logic should be isolated behind an adapter or service boundary.
- Whiteboard functionality must not introduce dependencies into existing learning modules.

## NFR-05: Compatibility

- Support the desktop browsers already supported by YouDemy.
- The editor should work with standard mouse and trackpad interactions.
- Touch support should be considered where supported by the selected canvas engine.

---

# 6. System Architecture

## 6.1 Existing Application Architecture

The Whiteboard module should extend the existing YouDemy application rather than introduce a separate application or backend.

Reuse:

- Existing React frontend.
- Existing Spring Boot backend.
- Existing PostgreSQL database.
- Existing Spring Security and JWT authentication.
- Existing Flyway migration process.
- Existing API error-handling conventions.
- Existing deployment and environment configuration.

## 6.2 High-Level Architecture

```text
                    YouDemy Frontend
                           |
             +-------------+-------------+
             |                           |
       Existing Modules             Whiteboards
             |                           |
       Learning Features          Whiteboard Dashboard
                                         |
                                   Whiteboard Editor
                                         |
                                  Canvas Engine Adapter
                                         |
                                   Canvas Engine
                                         |
                                Local Editor State
                                         |
                                  Autosave Manager
                                         |
                                      API Client
                                         |
                    Spring Boot Backend
                                         |
                              Whiteboard Controller
                                         |
                               Whiteboard Service
                                         |
                            Whiteboard Repository
                                         |
                                  PostgreSQL
```

Whiteboards and learning modules share authentication and infrastructure only. They must remain separate in their domain models and business logic.

## 6.3 Frontend Architecture

Suggested structure:

```text
src/
├── features/
│   └── whiteboards/
│       ├── api/
│       │   └── whiteboardApi.ts
│       ├── components/
│       │   ├── WhiteboardCard.tsx
│       │   ├── WhiteboardGrid.tsx
│       │   ├── WhiteboardToolbar.tsx
│       │   ├── WhiteboardPropertiesPanel.tsx
│       │   ├── WhiteboardCanvas.tsx
│       │   ├── WhiteboardExportMenu.tsx
│       │   └── WhiteboardSaveStatus.tsx
│       ├── hooks/
│       │   ├── useWhiteboards.ts
│       │   ├── useWhiteboard.ts
│       │   ├── useWhiteboardAutosave.ts
│       │   └── useWhiteboardHistory.ts
│       ├── editor/
│       │   ├── canvasAdapter.ts
│       │   ├── documentSerializer.ts
│       │   ├── exportService.ts
│       │   └── mindMapService.ts
│       ├── pages/
│       │   ├── WhiteboardsPage.tsx
│       │   └── WhiteboardEditorPage.tsx
│       ├── types/
│       │   └── whiteboard.ts
│       └── utils/
│           ├── documentValidation.ts
│           └── whiteboardUtils.ts
```

This is a suggested logical structure. Adapt it to the existing project conventions rather than restructuring unrelated frontend modules.

### Frontend Responsibilities

**Whiteboards Dashboard**
- Retrieve and display boards.
- Create, rename, duplicate and delete boards.
- Search and sort boards.

**Whiteboard Editor**
- Manage editor lifecycle.
- Handle canvas interactions.
- Display toolbar and properties.
- Coordinate save and export operations.

**Canvas Adapter**
- Isolate the selected canvas library.
- Convert between the library's document format and the application's persistence format.
- Provide a stable interface for editor operations.

**Autosave Manager**
- Detect document changes.
- Debounce save operations.
- Track pending changes.
- Handle failed requests and retries.
- Prevent stale responses from incorrectly updating save status.

## 6.4 Backend Architecture

Suggested structure:

```text
src/main/java/.../
└── whiteboard/
    ├── controller/
    │   └── WhiteboardController.java
    ├── service/
    │   └── WhiteboardService.java
    ├── repository/
    │   └── WhiteboardRepository.java
    ├── entity/
    │   └── Whiteboard.java
    ├── dto/
    │   ├── CreateWhiteboardRequest.java
    │   ├── UpdateWhiteboardRequest.java
    │   ├── WhiteboardResponse.java
    │   └── WhiteboardDocumentRequest.java
    ├── mapper/
    │   └── WhiteboardMapper.java
    └── exception/
        └── WhiteboardNotFoundException.java
```

Adapt package names and DTO conventions to the existing backend.

### Backend Responsibilities

**Controller**
- Expose whiteboard endpoints.
- Validate request structure.
- Return consistent API responses.

**Service**
- Enforce ownership.
- Handle board creation and updates.
- Manage duplication and deletion.
- Validate document versions.
- Update modification timestamps.

**Repository**
- Retrieve and persist whiteboard records.
- Support user-scoped queries.

**Entity**
- Represent the independent whiteboard domain.

## 6.5 Database Architecture

Use PostgreSQL JSONB for canvas document storage.

### Table: `whiteboards`

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | Owner of the whiteboard |
| title | VARCHAR(255) | Whiteboard title |
| document_data | JSONB | Canvas document |
| thumbnail_url | TEXT, nullable | Preview image location |
| is_favorite | BOOLEAN | Favorite status, optional |
| version | BIGINT | Document version |
| created_at | TIMESTAMP | Creation timestamp |
| updated_at | TIMESTAMP | Last modification timestamp |

### Database Rules

- `id` must be the primary key.
- `user_id` must reference the existing user table.
- Add an index on `user_id`.
- Add an index on `updated_at` if needed for dashboard sorting.
- Store the canvas document in JSONB.
- Use the existing Flyway migration process.
- Do not add playlist, video, note or collection foreign keys.

### Independence Rule

The whiteboards table must not contain:

```text
playlist_id
video_id
note_id
collection_id
```

Whiteboards belong directly to users.

### Document Storage

The JSONB document should contain the canvas-engine-compatible scene or document representation.

It may include:

- Objects.
- Shapes.
- Text.
- Freehand strokes.
- Connectors.
- Mind map nodes.
- Object positions.
- Object styling.
- Grouping and layer information.
- Canvas metadata.

Large binary assets should not be embedded directly into the JSONB document. Store them in object storage and reference them from the document when image uploads are introduced.

## 6.6 API Architecture

Suggested REST endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/whiteboards` | Get current user's whiteboards |
| POST | `/api/whiteboards` | Create a whiteboard |
| GET | `/api/whiteboards/{id}` | Get a whiteboard |
| PUT | `/api/whiteboards/{id}` | Update title and/or document |
| PATCH | `/api/whiteboards/{id}` | Update selected metadata |
| POST | `/api/whiteboards/{id}/duplicate` | Duplicate a whiteboard |
| DELETE | `/api/whiteboards/{id}` | Delete a whiteboard |

### Create Whiteboard

`POST /api/whiteboards`

Example request:

```json
{
  "title": "Untitled Whiteboard"
}
```

The backend should create an empty document and associate it with the authenticated user.

### Get Whiteboards

`GET /api/whiteboards`

Returns only boards belonging to the authenticated user.

### Get Whiteboard

`GET /api/whiteboards/{id}`

Returns:

- Board metadata.
- Canvas document.
- Current document version.

### Update Whiteboard

`PUT /api/whiteboards/{id}`

Example request:

```json
{
  "title": "System Architecture",
  "documentData": {},
  "expectedVersion": 4
}
```

The backend should:

1. Verify ownership.
2. Validate the document.
3. Check the expected version.
4. Persist the document.
5. Increment the version.
6. Update the modification timestamp.

If the expected version is stale, return a conflict response rather than silently overwriting newer content.

### Duplicate Whiteboard

`POST /api/whiteboards/{id}/duplicate`

Creates a new board owned by the authenticated user with a copy of the original document.

### Delete Whiteboard

`DELETE /api/whiteboards/{id}`

Deletes only the requested board after verifying ownership.

---

# 7. Canvas Engine and Technology Decisions

## 7.1 Recommended Primary Engine: Excalidraw

Use Excalidraw as the initial canvas engine.

Reasons:

- Provides an established freeform drawing experience.
- Supports shapes, arrows, text and selection.
- Provides an infinite-canvas-style interaction model.
- Avoids building core canvas interactions from scratch.
- Fits the visual brainstorming side of the Hybrid Whiteboard.

The application should isolate Excalidraw-specific implementation behind a canvas adapter.

## 7.2 Hybrid Functionality

The hybrid experience should combine:

**Freeform Workspace**
- Drawing.
- Shapes.
- Arrows.
- Text.
- Sticky notes.
- Visual brainstorming.

**Structured Diagramming**
- Connected shapes.
- Flowchart-style diagrams.
- Hierarchical node relationships.
- Mind maps.

For version 1, implement structured diagramming using supported canvas primitives and application-level relationships.

Do not introduce React Flow or a second canvas engine immediately. Multiple engines create additional complexity around selection, grouping, persistence, undo/redo, zoom and export.

If future requirements demand more advanced graph layout or specialized diagram behavior, evaluate a dedicated diagramming engine as a separate architectural decision.

## 7.3 Technology Responsibilities

| Technology | Responsibility |
|---|---|
| React + TypeScript | Whiteboard UI |
| Excalidraw | Primary canvas engine |
| Spring Boot | Backend APIs and business logic |
| PostgreSQL | Whiteboard persistence |
| JSONB | Canvas document storage |
| Flyway | Database migrations |
| Spring Security + JWT | Authentication and authorization |
| Existing TanStack Query setup | API state and server data |
| Existing Axios setup | HTTP communication |

### Important Implementation Rule

Before integrating Excalidraw, verify the current package version, API compatibility, export support, customization limitations and license terms.

Do not assume every requirement is natively supported by the library. Identify which features need application-level implementation.

---

# 8. Autosave and Document Persistence Strategy

Autosave is one of the most important parts of this feature. It must be designed properly from the beginning.

## 8.1 Recommended Flow

```text
User performs canvas operation
          |
          v
Canvas document changes
          |
          v
Update local editor state
          |
          v
Mark document as dirty
          |
          v
Debounce save operation
          |
          v
Send document to backend
          |
          v
Validate ownership and version
          |
          v
Persist JSONB document
          |
          v
Increment document version
          |
          v
Update save status
```

## 8.2 Autosave Rules

- Do not save on every pointer movement.
- Debounce frequent document changes.
- Ensure only the latest document is eventually persisted.
- Handle requests that complete out of order.
- Retry recoverable failures.
- Preserve dirty state until the backend confirms a successful save.
- Display an error if saving cannot complete.
- Avoid silently discarding unsaved content when navigating away.

A reasonable starting debounce interval is approximately 1–2 seconds after editing activity stops. Tune it based on document size and observed performance.

## 8.3 Concurrency

Use optimistic locking with the document version.

The frontend sends the version it last loaded or successfully saved. The backend rejects stale updates.

This protects against accidental overwrites caused by multiple tabs, delayed requests or future collaboration features.

Real-time collaboration is not part of version 1.

---

# 9. Phased Implementation Backlog

Implementation should be incremental. Complete and verify each phase before moving to the next.

## Phase WB-0: Foundation and Canvas Evaluation

**Goal:** Establish the technical foundation before building the editor.

Tasks:

- Review the existing frontend and backend architecture.
- Review authentication and user ownership patterns.
- Evaluate Excalidraw integration.
- Verify license and package compatibility.
- Create the whiteboards feature module.
- Define canvas document serialization.
- Define API contracts.
- Design the database migration.
- Establish a basic editor prototype.

**Deliverable:** A working canvas prototype and approved technical foundation.

## Phase WB-1: Whiteboard Dashboard and Backend CRUD

**Goal:** Allow users to manage independent whiteboards.

Tasks:

- Create the whiteboards database migration.
- Implement the Whiteboard entity.
- Implement repository and service.
- Implement create endpoint.
- Implement list endpoint.
- Implement get-by-ID endpoint.
- Implement rename/update endpoint.
- Implement delete endpoint.
- Implement duplicate endpoint.
- Enforce user ownership.
- Build the Whiteboards dashboard.
- Add create, open, rename, duplicate and delete actions.
- Add empty and loading states.
- Add dashboard search and sorting.

**Acceptance Criteria:**

- Authenticated users can create multiple whiteboards.
- Users can access only their own boards.
- Board management works after refreshing the application.
- Existing YouDemy modules continue working unchanged.

**Deliverable:** A functional Whiteboards dashboard with persistent board management.

## Phase WB-2: Core Canvas Editor

**Goal:** Deliver the primary drawing experience.

Tasks:

- Integrate Excalidraw.
- Implement editor routing.
- Implement infinite-canvas navigation.
- Add pan and zoom.
- Add freehand drawing.
- Add eraser.
- Add rectangle, ellipse and diamond.
- Add lines and arrows.
- Add text elements.
- Add sticky notes.
- Implement individual selection.
- Implement multi-selection.
- Implement grouping and ungrouping.
- Add undo and redo.
- Add editor toolbar.
- Add basic properties panel.

**Acceptance Criteria:**

- Users can create and manipulate all supported basic objects.
- Canvas interactions remain responsive.
- Undo and redo work for supported operations.
- The editor can load an existing board.

**Deliverable:** A usable freeform whiteboard editor.

## Phase WB-3: Persistence and Autosave

**Goal:** Make the editor reliably persistent.

Tasks:

- Implement document serialization.
- Implement document deserialization.
- Implement document update endpoint.
- Implement debounced autosave.
- Implement save status indicators.
- Implement version-based optimistic locking.
- Handle failed saves.
- Handle out-of-order save responses.
- Restore saved documents after reopening.
- Test reload and navigation behavior.
- Add document size validation.

**Acceptance Criteria:**

- Changes are saved automatically.
- Reopening a board restores its latest successfully saved content.
- Failed saves are visible.
- Older requests cannot overwrite newer documents.
- No false "Saved" state is displayed.

**Deliverable:** A persistent whiteboard with reliable autosave.

## Phase WB-4: Hybrid Diagramming and Mind Maps

**Goal:** Add structured diagramming to the freeform canvas.

Tasks:

- Implement connected-shape behavior.
- Implement connection attachment points where supported.
- Preserve connections when objects move.
- Add flowchart-style diagrams.
- Implement mind map creation.
- Implement parent-child node relationships.
- Add nested mind map nodes.
- Add node styling.
- Ensure structured relationships survive serialization.

**Acceptance Criteria:**

- Users can create connected diagrams.
- Users can build hierarchical mind maps.
- Moving nodes preserves their relationships.
- Saved diagrams reopen correctly.

**Deliverable:** A hybrid freeform and structured diagramming experience.

## Phase WB-5: Advanced Editing and Organization

**Goal:** Improve control over complex whiteboards.

Tasks:

- Implement layer ordering.
- Implement bring forward and send backward.
- Implement bring to front and send to back.
- Implement object locking where supported.
- Implement alignment tools.
- Implement distribution tools.
- Improve contextual properties panel.
- Improve multi-object editing.
- Test larger documents.

**Acceptance Criteria:**

- Users can organize complex boards.
- Layer ordering works correctly.
- Alignment and distribution produce predictable results.
- Existing editing operations continue to work.

**Deliverable:** A more capable visual workspace.

## Phase WB-6: Export

**Goal:** Allow users to export their work.

Tasks:

- Implement PNG export.
- Implement SVG export.
- Implement PDF export.
- Add export menu.
- Handle large canvas content.
- Handle empty boards.
- Verify export appearance.
- Test exports containing shapes, text, connectors and mind maps.

**Acceptance Criteria:**

- Users can export boards in all three formats.
- Exported files preserve supported visual content.
- Export does not modify the saved board.

**Deliverable:** Complete first-version export functionality.

## Phase WB-7: Stabilization and Release

**Goal:** Prepare the first version for production.

Tasks:

- Backend unit tests.
- Backend integration tests.
- Frontend component tests.
- Editor interaction tests.
- API authorization tests.
- Autosave reliability tests.
- Document serialization tests.
- Export tests.
- Performance testing.
- Browser compatibility testing.
- Accessibility review.
- Documentation updates.
- Deployment verification.

**Acceptance Criteria:**

- All critical user journeys work.
- No cross-user access is possible.
- No known critical data-loss issue remains.
- Existing YouDemy functionality remains unaffected.
- Deployment and migration processes are verified.

**Deliverable:** YouDemy Hybrid Whiteboard V1.

---

# 10. Testing Strategy

## Backend Tests

- Create whiteboard.
- List whiteboards by authenticated user.
- Retrieve owned whiteboard.
- Reject access to another user's board.
- Update title.
- Update document.
- Reject stale document versions.
- Duplicate board.
- Delete board.
- Validate document payload.
- Verify database migration.

## Frontend Tests

- Dashboard rendering.
- Empty state.
- Board creation.
- Board navigation.
- Rename and delete actions.
- Duplicate action.
- Canvas initialization.
- Shape creation.
- Drawing and erasing.
- Text editing.
- Sticky note editing.
- Selection and grouping.
- Undo and redo.
- Mind map creation.
- Autosave status.
- Reload and restore.
- Export actions.

## Integration Tests

- Create a board and save canvas content.
- Reload the board and verify restored content.
- Edit and save an existing board.
- Simulate a failed save.
- Simulate stale document updates.
- Verify user ownership.
- Export a board containing different object types.

---

# 11. Security and Data Ownership

Whiteboards must use the existing YouDemy authentication mechanism.

Every API request must derive the current user from the authenticated security context.

The backend must never trust a frontend-provided user ID for ownership decisions.

All queries must be scoped to the authenticated user.

Example:

```text
Find whiteboard where:
    id = requestedWhiteboardId
    AND user_id = authenticatedUserId
```

A board belonging to another user should not be accessible through guessing or modifying its UUID.

---

# 12. Future Roadmap — Beyond V1

The following features should not delay the first release.

## V1.1 — Templates and Productivity

- Architecture diagram templates.
- Flowchart templates.
- Mind map templates.
- Brainstorming templates.
- Kanban-style planning templates.
- Frames and sections.
- Improved keyboard shortcuts.
- Improved object search.

## V1.2 — Import and Advanced Editing

- Import supported canvas documents.
- Improved PDF export.
- Image uploads.
- More advanced connector routing.
- Automatic mind map layouts.
- More diagram shapes.
- Version history and restore.

## V2.0 — AI Assistance

- Generate flowcharts from text.
- Generate mind maps from prompts.
- Generate architecture diagrams.
- Convert structured text into diagrams.
- AI-assisted diagram editing.

## V3.0 — Collaboration

- Real-time collaboration.
- Multiple users editing one board.
- Live cursors.
- Comments.
- Sharing permissions.
- Board invitations.
- Collaborative brainstorming.

---

# 13. Definition of Done

The first version is considered complete when:

- Users can access the independent Whiteboards section.
- Users can create, rename, duplicate and delete boards.
- Users can draw on an infinite canvas.
- Users can use shapes, lines, arrows and text.
- Users can create and edit sticky notes.
- Users can select, group and manipulate objects.
- Undo and redo work.
- Styling controls work.
- Structured connectors work.
- Basic mind maps work.
- Layer and alignment controls work.
- Autosave reliably persists changes.
- Boards reopen with their saved content.
- Users can export PNG, SVG and PDF.
- Backend ownership checks are enforced.
- Automated tests cover critical functionality.
- Existing YouDemy features are not affected.

---

# 14. Non-Negotiable Architectural Constraints

1. Whiteboards must be an independent domain module.
2. Whiteboards must not reference playlists, videos, notes or collections.
3. Whiteboards must reuse existing YouDemy authentication.
4. Whiteboards must use the existing PostgreSQL database.
5. Database changes must use Flyway.
6. Canvas documents must be persisted independently.
7. Canvas-engine-specific code must be isolated.
8. Autosave must include failure handling and version protection.
9. The backend must enforce ownership on every operation.
10. Existing YouDemy modules must not be refactored unnecessarily to implement Whiteboards.
11. Do not implement real-time collaboration in V1.
12. Do not build a custom canvas engine from scratch.

---

# 15. Final Recommendation

Build the feature in this order:

1. Independent dashboard and CRUD.
2. Core Excalidraw-based canvas editor.
3. Reliable persistence and autosave.
4. Structured connectors and mind maps.
5. Layers and alignment.
6. PNG, SVG and PDF export.
7. Stabilization and release.

The most important technical decision is to establish a stable document model and autosave strategy early. A visually impressive editor that loses user work is a failed product.

**Target outcome:** YouDemy should have a standalone visual workspace that feels like a combination of Excalidraw's freeform drawing and Eraser-style technical diagramming, without becoming dependent on the learning modules already present in YouDemy.
