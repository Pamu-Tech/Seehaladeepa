"use client";
import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * A link that fetches the next page only when someone points at, focuses or
 * touches it. Next.js would otherwise fetch every linked page that is on
 * screen, which costs readers on mobile data several times the page itself.
 */
export default function Link(props: Omit<ComponentProps<typeof NextLink>, "prefetch">) {
  const [wanted, setWanted] = useState(false);
  const want = () => setWanted(true);
  return <NextLink {...props} prefetch={wanted ? null : false} onMouseEnter={want} onTouchStart={want} onFocus={want} />;
}
