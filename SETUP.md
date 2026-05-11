# Task Manager — Setup Guide

## Step 1: Create a Supabase Project (free)

1. Go to **https://supabase.com** → Sign up (free)
2. Click **New Project**, name it "Task Manager"
3. Wait ~1 minute for it to initialize
4. Go to **Settings → API** and copy:
   - **Project URL** (looks like `https://xxxx.supabase.co`)
   - **anon / public** key (long string starting with `eyJ`)

---

## Step 2: Create the Database Tables

In Supabase → **SQL Editor** → paste and run:

```sql
-- Team members table
CREATE TABLE members (
  id         uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name       text NOT NULL,
  phone      text,
  role       text DEFAULT 'member',
  manager_id uuid REFERENCES members(id),
  department text,
  created_at timestamptz DEFAULT now()
);

-- Tasks table
CREATE TABLE tasks (
  id          uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title       text NOT NULL,
  description text,
  notes       text,
  priority    text DEFAULT 'medium',
  status      text DEFAULT 'pending',
  assigned_to uuid REFERENCES members(id),
  deadline    date,
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

-- Security: only you (logged-in admin) can access data
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks   ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_members" ON members USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "admin_tasks"   ON tasks   USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
```

---

## Step 3: Create Your Admin Account

In Supabase → **Authentication → Users** → **Add user**:
- Email: your email
- Password: choose a strong password
- Click **Create user**

---

## Step 4: Add Your Credentials to the App

Open **`app.js`** and replace the top two lines:

```js
const SUPABASE_URL      = 'https://xxxx.supabase.co';   // ← your Project URL
const SUPABASE_ANON_KEY = 'eyJ...';                      // ← your anon key
```

Save the file.

---

## Step 5: Host the App (free options)

### Option A — Netlify (easiest, 2 minutes)
1. Go to **https://netlify.com** → Sign up
2. Drag and drop the entire `TaskManager` folder onto the Netlify page
3. You get an instant URL like `https://random-name.netlify.app`

### Option B — GitHub Pages
1. Create a GitHub repo, upload all files
2. Go to **Settings → Pages → Deploy from main branch**
3. URL: `https://yourusername.github.io/repo-name`

---

## Step 6: Install on iPhone

1. Open **Safari** on your iPhone
2. Navigate to your app URL
3. Tap the **Share** button (square with arrow) at the bottom
4. Scroll down → tap **"Add to Home Screen"**
5. Tap **Add**

The app icon appears on your home screen like a native app!

---

## How to Use

| Action | How |
|--------|-----|
| **Add team members** | Team tab → + button → enter name & WhatsApp number |
| **Create a task** | Tap the **+** button in the nav bar |
| **Notify via WhatsApp** | After creating a task, the WhatsApp sheet opens automatically — tap "Open WhatsApp" then Send |
| **Track tasks** | Tasks tab — filter by status, member, or priority |
| **Update task status** | Open a task → tap Start / Complete / Cancel |
| **Edit task or member** | Tap the ✏️ icon |

---

## WhatsApp Phone Number Format

Enter numbers with country code, **no spaces or dashes**:
- Egypt: `201xxxxxxxxx`  (not `01xxxxxxxxx`)
- UAE: `971xxxxxxxxx`
- Saudi Arabia: `966xxxxxxxxx`
