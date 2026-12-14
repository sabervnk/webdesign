# Classer project conventions

- Use a shared editor for every multiline or free-form writing surface, including new features. Use RichTextEditor for chat, reviews, replies and other surfaces that store rich formatting. Use PlainTextEditor for fields whose values are stored as plain text.
- Keep short structured fields such as names, email addresses and search terms as their appropriate input types. Use SearchInput for search fields and the shared searchable select for option lists.
- Provide format feedback on blur for email addresses and phone numbers. Keep required-field feedback on an explicit submission. Respect reduced-motion preferences.
- Use Persian digits (۰۱۲۳۴۵۶۷۸۹) for visible numbers and numeric inputs in Persian UI. Use Latin digits (0123456789) in other languages, and normalize numeric input before calculation or storage.
- Preview on the Classer demo Cloudflare branch and domain. Promote to production only after the user approves.
