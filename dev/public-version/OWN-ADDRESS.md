# Moving Spott to its own address

Why: Spott and the couple app share `danta3030tops.github.io`, and a browser lets pages on one address read each other's saved data. A separate address keeps them apart.

1. The owner picks and buys a domain.
2. Build the site: `python3 dev/public-version/build-site.py ~/spott-site <domain>`. It works in any empty folder.
3. Put that folder in a new GitHub repository (for example `spott`), turn on Pages, and set the domain and "Enforce HTTPS" there.
4. At the domain seller, point the domain at GitHub Pages (GitHub shows the records to add).
5. Supabase, Gym Public → Authentication → URL Configuration: set Site URL to the new address and add it to Redirect URLs. Keep the old address in the list for a while.
6. Test on a phone: sign in, sign up, reset a password, open a group invite link.
7. In `public/config.js` set `movedTo` to the new address, bump `public/sw.js` and push. The old address then tells people where to go.

People sign in once more at the new address and add it to their Home Screen again. Workouts, plans and synced photos come back from their account. Anything a phone never synced stays on the old address, which is why the notice tells people to sync first.
