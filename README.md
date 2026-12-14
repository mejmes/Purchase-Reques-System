# NRCP e-Purchase Request System

A browser app for preparing, printing and tracking Purchase Requests on the
Appendix 60 form at the National Research Council of the Philippines. It has
no server and no sign-in: everything runs in the browser.

## What it does

- **PR Form**: fill in an Appendix 60 Purchase Request with a live print
  preview, a QR code, attachments and a suggested mode of procurement.
- **ICT Catalog**: brand-neutral specifications and estimated Philippine
  market prices for ICT equipment. "Add to PR Form" puts an item into the
  form, and a budget planner shows what an MOOE or Capital Outlay budget buys.
- **PR Dashboard**: search, reopen, reprint and delete saved PRs. Backs up to
  a JSON file or, automatically, to a Google Drive for desktop folder.
- **Reports & Analytics**: spending by office and PR counts by status.

The user manual is `NRCP_PR_System_User_Manual.html`.

## Files

| File | What it is |
| --- | --- |
| `NRCP_PR_System.html` | The app page |
| `script.js` | PR form, dashboard, reports, printing and backup |
| `ict-catalog.js` | ICT Catalog tab: equipment data, prices and budget planner |
| `style.css` | All styling |
| `manifest.webmanifest`, `icons/` | App name and icons, so it can be installed |
| `sw.js` | Lets the installed app open without internet |
| `index.html` | Forwards the site's front page to the app |

## Running it

**From the folder:** double-click `NRCP_PR_System.html`. Everything works,
but it can't be installed as an app this way.

**As an installed app:** the folder has to be served from a web address
(`https://...`, or `http://localhost` for testing). Open the address in
Edge or Chrome and choose **Install app** (Edge: the app icon in the address
bar, or ... > Apps > Install). It then opens in its own window with a Start
menu and taskbar icon.

To try it on this computer, run this in the folder and open
<http://localhost:8000/>:

```
python -m http.server 8000
```

## Saved data

PRs, fund clusters and settings are stored in the browser, separately for
each web address. Opening the app from a new address (a file on disk,
localhost, or a hosted site) starts with no PRs. To move your PRs, use
**Export Backup** where they are now and **Import Backup** in the new place.

Attachments are kept in the browser too, and in the Drive backup if it is
turned on.

## Making changes

When you change `style.css`, `script.js` or `ict-catalog.js`, update the
`?v=` tag where `NRCP_PR_System.html` loads them, so browsers fetch the new
file instead of an old saved copy. To update catalog prices, edit the low
and high numbers in `ict-catalog.js` and its `BASE_DATE`.

## Before hosting it publicly

The "Requested by" and "Approved by" lists in `script.js` contain the names
and positions of NRCP officials. Anything in a public repository or on a
public site can be read by anyone.
