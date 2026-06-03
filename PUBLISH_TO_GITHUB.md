# Publish This Frontend To GitHub

Use this folder:

`C:\Users\makar\OneDrive\Desktop\My\mykarkhana\frontend-latest-2026-06-03`

Run this frontend with:

`C:\Users\makar\OneDrive\Desktop\My\mykarkhana\frontend-latest-2026-06-03\start.cmd`

## Fastest Publish Flow

1. Create a new empty GitHub repository in your browser.
2. Copy the repository URL.
3. Open PowerShell in this folder.
4. Run:

```powershell
powershell -ExecutionPolicy Bypass -File .\publish-to-github.ps1
```

5. When prompted, enter:
   - your Git author name
   - your Git author email
   - the GitHub repository URL

The script will:

- initialize a standalone git repo in this folder
- configure local git author details
- add all files
- create an initial commit
- connect `origin`
- push `main` to GitHub

## Manual Commands

```powershell
git init -b main
git config user.name "Your Name"
git config user.email "you@example.com"
git add .
git commit -m "Initial frontend publish"
git remote add origin https://github.com/YOUR-USER/YOUR-REPO.git
git push -u origin main
```

## Notes

- This machine does not currently have the GitHub CLI (`gh`) installed, so repository creation should be done in the GitHub website first.
- If `origin` already exists, replace it with:

```powershell
git remote set-url origin https://github.com/YOUR-USER/YOUR-REPO.git
```
