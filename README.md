# Costly – Student Budgeting Prototype

A polished, mobile-first React + Tailwind prototype for **Costly**, a student-focused budgeting app that:

- Automatically splits income into **Rent**, **Essentials**, **Guilt-free spending**, and **Savings**
- Locks rent in a protected **Rent Vault**
- Shows a clear **“You can safely spend €X”** message
- Adds simple subcategories inside **Essentials** and **Guilt-free** for extra visibility, without complexity

## Project structure

- `index.html` – Root HTML shell
- `src/main.tsx` – React entry
- `src/App.tsx` – All screens and UI logic
- `src/index.css` – Tailwind + base styles
- `tailwind.config.cjs` / `postcss.config.cjs` – Tailwind setup
- `package.json` – Vite + React + Tailwind dependencies

## Screens in the prototype

- **Onboarding / Welcome** – explains Costly and CTA to get started
- **Setup flow** – income, rent, category targets, and subcategory sliders
- **Home dashboard** – main pots, safe-to-spend, recent auto-split
- **Rent Vault** – locked rent view
- **Essentials breakdown** – groceries, subscriptions, transport, physical activities
- **Guilt-free breakdown** – restaurants, clubs, shopping, travel
- **Spending insights** – category-level overview
- **Savings** – goal and progress
- **Smart adjustment** – low-income example where guilt-free shrinks first
- **Notifications** – example alerts and copy

## Running the prototype

From `Desktop/projects/Prototype_App`:

```bash
npm install
npm run dev
```

Then open the shown URL in a mobile-sized viewport (e.g. 375×812) for the intended experience.

