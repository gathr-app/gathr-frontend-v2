# Migration Guide: RSVPs and Attendance Refactor

This document outlines the step-by-step changes required to migrate the frontend from the old `rsvps` and `attendanceFormResponses` collections to the new `rsvpMappings` and `attendanceItems` collections. It also covers the removal of the deprecated `points` system and `startDateWithEntropy`.

## 1. Update Interfaces
**File:** `utils/interfaces.ts`

1.  **Remove** the `points` and `formId` properties from the `RsvpItem` interface.
2.  **Add** a `docId` property (string) to `RsvpItem` to reference the post ID (since `formId` is deprecated).
3.  **Create** a new interface `RsvpMapping` representing the new Firestore document:
    ```typescript
    export interface RsvpMapping {
      by: string; // email
      on: string; // post docId
      at: number; // timestamp
      startDate: number;
      status: RsvpStatus;
      occurrence: number;
    }
    ```
4.  **Create** a new interface `AttendanceItem` representing the new Firestore document:
    ```typescript
    export interface AttendanceItem {
      by: string; // email
      on: string; // post docId
      at: number; // timestamp
      additionalData?: Record<string, string | string[]>;
      occurrence: number;
    }
    ```
5.  **Remove** or update `ShowedUpItem` if strictly tied to old structure, though it can likely be adapted to use `AttendanceItem`.

## 2. Refactor Cache Logic
**File:** `utils/cache.ts`

### `RsvpCache` Class
1.  **Update `fetchRsvpItem(docId, forceRefresh)`**:
    *   Change the Firestore query to fetch from collection `rsvpMappings`.
    *   Query clause: `.where("on", "==", docId)`.
    *   **Aggregation Logic**: Iterate through the fetched `RsvpMapping` documents and manually populate the `accepted`, `declined`, `tentative`, and `notResponded` arrays in the returned `RsvpItem` object based on the `status` field.
    *   Ensure the returned `RsvpItem` has `docId` set to the function argument `docId` and `points` is removed (or set to 0 if temporarily needed).
2.  **Update `getRsvpStatusForEmail(docId, email, forceRefresh)`**:
    *   Change logic to query `rsvpMappings` directly if not cached.
    *   Query clause: `.where("on", "==", docId).where("by", "==", email)`.
    *   Return the `status` field from the document, or `"notInvited"` if empty.
3.  **Update `setRsvpCacheForEmail(docId, email, newStatus)`**:
    *   Update the local `this.rsvps[docId]` arrays to reflect the change, similar to current logic but ensuring it matches the new aggregation strategy.

## 3. Refactor Feed & Pagination
**File:** `utils/api/feed.ts`

### `UpcomingPostPaginator` Class
1.  **Constructor**: Remove `startDateWithEntropy` logic. Initialize pagination based on `startDate` and `docId`.
2.  **Update `getRsvpsPerRsvpStatus()`**:
    *   Change collection reference from `rsvps` to `rsvpMappings`.
    *   Update query: `.where("by", "==", this.email).where("status", "==", this.rsvpStatus).orderBy("startDate", "asc")`.
    *   **Pagination**: Use `.startAfter(this.lastDate, this.lastDocId)` (you will need to track `lastDocId` in the class).
    *   Map the results: Since `rsvpMappings` are normalized, you can create ephemeral `RsvpItem` objects or strictly return the `docId` (`on` field) and the `startDate` to the loader.
    *   Update `lastDate` update logic to use `startDate` from the last doc.

## 4. Refactor Organization & Attendance Logic
**File:** `utils/api/org.ts`

### `updatePoints` Function
*   **Remove** this function entirely.

### `FormResponseIndividualHandler` Class
1.  **Properties**: Remove `points`.
2.  **Method `getShowedUp()`**:
    *   Change collection from `attendanceFormResponses` to `attendanceItems`.
    *   Query clause: Change `.where("formId", "==", this.rsvpItem.formId)` to `.where("on", "==", this.rsvpItem.docId)` (assuming `RsvpItem` now has `docId`).
3.  **Method `updatePoints()`**: Remove this method.
4.  **Method `refresh()`**:
    *   Remove references to `points`.
    *   Ensure logic uses the `attendanceItems` fetched in `getShowedUp`.

### `FormResponseHandler` Class
1.  **Method `refreshAll(semester, force)`**:
    *   Remove `points` aggregation logic.
    *   Ensure `rsvpItem` passed to `semesterMappings` is compatible with the changes in `RsvpCache`.

## 5. UI Components & Deep Linking Updates

### Remove Points UI
**File:** `components/semesterSummaryItem.tsx`
1.  **Remove** the `isPointMode` prop and conditional rendering.
2.  **Remove** the `updatePoints` call and the +/- buttons UI.
3.  **Remove** `points` display.

**File:** `components/createTabs/semesterSummary.tsx`
1.  **Remove** the "Points" option from the Segmented Control (or remove the control if it only had Stats/Points).
2.  **Remove** `Export attendee points` context menu action.

### Update Check-in Logic
**File:** `app/(modals)/checkin.tsx`
1.  **Update params**: Change `const params = useLocalSearchParams();` usage. Expect `postId` (or `docId`) instead of `formId`.
2.  **Update fetch body**: In the `checkin` cloud function call, replace `formId: params.formId` with `postId: params.postId` (ensure the backend function is updated to accept `postId`).

**File:** `app/home/index.tsx`
1.  **Update Deep Link Handling**: In the `useEffect` handling `GlobalData.deepLinkData`:
    *   Change `if (deepLinkData.formId)` to `if (deepLinkData.postId)`.
    *   Update the push URL: `/checkin?postId=${deepLinkData.postId}`.

**File:** `components/createPostTabs/analytics.tsx`
1.  **Update Copy Link**: Change the clipboard URL from `.../home?formId=${rsvpItem.formId}` to `.../home?postId=${gathrPostData.docId}`.

**File:** `app/_layout.tsx`
1.  **Update `formatDeepLinkIfNeeded`**: Ensure parsing logic supports `postId` if it was explicitly filtering for `formId`.

## 6. Cleanup
1.  **Search** for any remaining usage of `formId`, `startDateWithEntropy`, or `points` (in the context of RSVPs) across the codebase and remove/refactor.
