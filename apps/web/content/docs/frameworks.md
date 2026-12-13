---
title: Next.js and Vite setup
description: The exact files to touch in Next.js and in a Vite app and how to keep the story file stable.
order: 3
group: Start here
---

The component is the same in every framework. What changes is where the CSS import goes and how the JSON file is loaded. This page shows both of the most common setups.

## Next.js with the app router

Put the import of the styles in `app/globals.css` right after the Tailwind line. Then use the component in any page.

```tsx
// app/our-trip/page.tsx
import { Journey } from "journey-atlas/react";
import content from "@/journey.json";

export default function Page() {
  return <Journey content={content} assets={{ earthTexture: "/journey/earth.webp" }} />;
}
```

Importing the JSON directly gives you a value that never changes between renders. That matters because the component compares the content by reference and rebuilds the whole globe whenever it sees a new object.

## Vite with React

Add the import to `src/index.css` and use the component in `App.tsx`. Vite can import JSON files out of the box.

```tsx
import { Journey } from "journey-atlas/react";
import content from "./journey.json";

export default function App() {
  return <Journey content={content} assets={{ earthTexture: "/journey/earth.webp" }} />;
}
```

## When the story comes from somewhere else

If you fetch the file at run time then keep the result in state or in `useMemo` so it is the same object on every render.

```tsx
const [content, setContent] = useState<unknown>(null);
useEffect(() => {
  fetch("/journey.json").then((r) => r.json()).then(setContent);
}, []);
return content ? <Journey content={content} assets={assets} /> : null;
```

## Giving it room

The globe fills the screen of its parent. In a full page that is what you want. If you embed it in the middle of an article then give its parent a fixed height such as `h-[640px]` and the globe will fit inside. The [examples page](/examples) embeds it in a framed window exactly like that.

## Server rendering

The story text is rendered on the server so search engines see it. The 3D part only starts in the browser. Nothing in your page needs a special flag for that.
