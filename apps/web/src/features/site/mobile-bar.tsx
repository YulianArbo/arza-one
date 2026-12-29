'use client';

import { useEffect, useState, type JSX } from 'react';

import { LOGIN_PATH } from './poster-content';
import { sectionHref } from './site-content';
import { SiteAction } from './site-sections';

// Barra del celular (vitrina «Retícula viva», 12/2026): «Ingresar» y «Cotizar» a la mano al pasar la
// portada; se esconde en el formulario de cotización y en el pie. El menú abierto la tapa.

const PAST_HERO = 0.8;

function crossesScreen(element: Element | null): boolean {
  if (element === null) return false;
  const { top, bottom } = element.getBoundingClientRect();
  return top < window.innerHeight * 0.85 && bottom > 0;
}

export function MobileBar(): JSX.Element {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const look = (): void => {
      const past = window.scrollY > window.innerHeight * PAST_HERO;
      const busy =
        crossesScreen(document.getElementById('cotizar')) ||
        crossesScreen(document.querySelector('.site-footer'));
      setOn(past && !busy);
    };
    look();
    window.addEventListener('scroll', look, { passive: true });
    return () => {
      window.removeEventListener('scroll', look);
    };
  }, []);
  return (
    <div role="group" aria-label="Accesos rápidos" data-on={on} className="site-mobile-bar">
      <SiteAction href={LOGIN_PATH} kind="soft">
        Ingresar
      </SiteAction>
      <SiteAction href={sectionHref('cotizar')} kind="main">
        Cotizar
      </SiteAction>
    </div>
  );
}
