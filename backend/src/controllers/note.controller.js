import * as noteService from "../services/note.service.js";

export async function listNotesController(req, res) {
  const notes = await noteService.listWorkspaceNotes(
    req.params.workspaceId,
    req.user.id
  );
  res.status(200).json({ success: true, notes });
}

export async function createNoteController(req, res) {
  const note = await noteService.createWorkspaceNote(
    req.params.workspaceId,
    req.user.id,
    req.body
  );
  res.status(201).json({ success: true, note });
}

export async function updateNoteController(req, res) {
  const note = await noteService.updateWorkspaceNote(
    req.params.workspaceId,
    req.params.noteId,
    req.user.id,
    req.body
  );
  res.status(200).json({ success: true, note });
}

export async function deleteNoteController(req, res) {
  const result = await noteService.deleteWorkspaceNote(
    req.params.workspaceId,
    req.params.noteId,
    req.user.id
  );
  res.status(200).json({ success: true, deletedId: result.id });
}
