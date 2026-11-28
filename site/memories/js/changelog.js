// Fleet-format changelog (see polecat-platform docs/SHELL-API.md). Newest first.
export const CHANGELOG = [
  { v: 3, ts: '', date: '', title: 'Many albums, each with its own link and people', kind: 'feature',
    items: ['Make as many albums as you like, each with its own name, its own link (…/memories/?a=your-name) and its own settings and tags.',
      'Choose exactly who can see each album by email; someone with the link who is not on the list can ask, and the album\'s keepers let them in.',
      'Rename an album or its link, archive it for a while and restore it, or delete it for good.',
      'The owner sees every album and adds admins; each admin makes and shares their own albums.',
      'A cleaner Keeper\'s page in tabs: Albums, People, Settings, Tag photos, Admins and Help.',
      'Adding a person no longer fails on some phones and browsers.'] },
  { v: 2, ts: '', date: '', title: 'Sign in, and admins decide who comes in', kind: 'feature',
    items: ['Sign in with Google, Microsoft, or your email (a sign-in link, or a password you confirm), instead of invite links.',
      'Admins add family by email, make other admins, and remove people on the admin page.',
      'Someone who signs in but is not on the list can ask for access with a note; admins approve or decline, and can be emailed about each request.',
      'Album settings, approved photo tags and unfinished tagging work are saved in Firebase for everyone, not in one browser.',
      'Photos you love follow you to every device you sign in on.'] },
  { v: 1, ts: '', date: '', title: 'The family album opens', kind: 'feature',
    items: ['A private, invite-only album for photos, letters and keepsakes, built for every generation of the family.',
      'Chapters, a decade-by-decade timeline, search by name, place or year, and a memory for today on the home page.',
      'A full-screen slideshow that keeps the screen awake, big labeled buttons, and three text sizes.',
      'Six looks to choose from: Heirloom, Gallery, Evening, Garden, Postcard and Clear view, each in light and dark.',
      'Save a copy of any photo, or a whole chapter at once; love a photo to keep it on your home page.',
      'Photos come from a shared Google Drive folder, so adding a picture is as easy as dropping it in a folder.'] },
];
export const LATEST_VERSION = CHANGELOG[0].v;
