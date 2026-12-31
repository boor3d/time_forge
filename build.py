"""Generate a portable HTML editor from the current local sources."""
import studio
studio.token = 'offline'
(studio.root / 'Atelier3D.html').write_text(studio.page(), encoding='utf-8')
