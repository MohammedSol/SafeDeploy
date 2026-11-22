"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";

const groups: { label: string; links: { href: string; label: string; icon: IconName }[] }[] = [
  { label: "Analyse", links: [
    { href: "/", label: "Tableau de bord", icon: "dashboard" },
    { href: "/sales", label: "Analyse des ventes", icon: "sales" },
    { href: "/predict", label: "Prévisions IA", icon: "forecast" },
    { href: "/models", label: "Registre des modèles", icon: "models" },
  ] },
  { label: "Exploitation", links: [
    { href: "/monitoring", label: "Monitoring", icon: "monitor" },
    { href: "/status", label: "État système", icon: "status" },
  ] },
];

function Navigation({ pathname, close }: { pathname: string; close?: () => void }) {
  return <nav aria-label="Navigation principale" className="nav-groups">
    {groups.map((group) => <div key={group.label}>
      <p className="nav-group-label">{group.label}</p>
      <ul>{group.links.map(({ href, label, icon }) => <li key={href}>
        <Link className="nav-item" href={href} onClick={close} title={label} aria-label={label} aria-current={pathname === href ? "page" : undefined}>
          <Icon name={icon}/><span>{label}</span>
        </Link>
      </li>)}</ul>
    </div>)}
  </nav>;
}

export function AppShell({ children, systemIndicator }: { children: ReactNode; systemIndicator: ReactNode }) {
  const pathname = usePathname();
  const title = groups.flatMap((group) => group.links).find((link) => link.href === pathname)?.label ?? "SafeDeploy";
  const drawer = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLButtonElement>(null);

  function changeTheme() {
    const root = document.documentElement;
    const dark = root.dataset.theme === "dark" ||
      (!root.dataset.theme && window.matchMedia("(prefers-color-scheme: dark)").matches);
    root.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("safedeploy-theme", root.dataset.theme); } catch { /* The current theme still applies. */ }
  }

  return <div className="app-shell">
    <a href="#contenu" className="skip-link">Aller au contenu</a>
    <aside className="sidebar">
      <Link href="/" className="brand" aria-label="SafeDeploy, accueil"><span className="brand-mark"><Icon name="logo"/></span><span>SafeDeploy</span></Link>
      <Navigation pathname={pathname} />
    </aside>
    <dialog ref={drawer} id="mobile-navigation" className="mobile-drawer" aria-label="Menu SafeDeploy" onClose={() => menu.current?.focus()}>
      <div className="drawer-heading">
        <span className="brand"><span className="brand-mark"><Icon name="logo"/></span>SafeDeploy</span>
        <button className="icon-button" type="button" aria-label="Fermer le menu" onClick={() => drawer.current?.close()}><Icon name="close"/></button>
      </div>
      <Navigation pathname={pathname} close={() => drawer.current?.close()} />
    </dialog>
    <div className="app-main">
      <header className="topbar">
        <div className="topbar-context">
          <button ref={menu} className="icon-button mobile-menu" type="button" aria-label="Ouvrir le menu" aria-controls="mobile-navigation"
            onClick={() => drawer.current?.showModal()}><Icon name="menu"/></button>
          <span className="breadcrumb-brand">SafeDeploy / </span><span className="breadcrumb-current">{title}</span>
        </div>
        <div className="topbar-actions">
          {systemIndicator}
          <button className="icon-button theme-toggle" type="button" aria-label="Changer le thème" onClick={changeTheme}>
            <span className="theme-moon"><Icon name="moon" size={18}/></span><span className="theme-sun"><Icon name="sun" size={18}/></span>
          </button>
        </div>
      </header>
      <main id="contenu" tabIndex={-1} className="app-content">{children}</main>
    </div>
  </div>;
}
