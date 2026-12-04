# Together, Apart design

The capture path reuses the Sweet Side booth, filters, tray, retake flow, frame selection, and printer output. Each selected image is normalized to a bounded JPEG only after consent. The guest client combines corresponding host/guest images into split canvases and passes those four canvases to the existing strip compositor.

With Supabase configured, the frontend calls one Edge Function with an unguessable guest token or a separate creator token. Only SHA-256 token hashes are stored in the database. The Edge Function is the sole reader of the private bucket and enforces expiration and action permissions. Without configuration, versioned JSON love-letter files carry the same bounded payload and are validated on import.
