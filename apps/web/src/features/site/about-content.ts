// Contenido de «Nosotros» (vitrina con material real, 12/2026). La misión, la visión, los valores y la
// política de calidad son el texto oficial del MN-SGC-001, numeral 6.1; la historia y el nombre
// salen de la Identidad de marca y del MN-ADM-001, numeral 6.5. No se cambian aquí sin cambiar antes
// el documento. No se afirman fechas, clientes ni cifras que no estén en ellos.

export const ABOUT_PATH = '/nosotros';
/** Página de la plataforma cuyo texto, si está publicado, reemplaza la historia. */
export const ABOUT_SLUG = 'nosotros';

export const STORY = [
  'Las organizaciones rara vez fallan por falta de ideas. Fallan porque sus procesos, sus datos y sus personas viven en islas.',
  'Un sistema aquí, una hoja de cálculo allá, una decisión que depende de quien recuerde cómo se hacía. El resultado es tiempo perdido, información que llega tarde y equipos que trabajan mucho sin ver avanzar lo importante.',
  'ARZA TECH existe para tender los puentes entre esas islas. Desde Bogotá, diseñamos, construimos y ponemos a funcionar la tecnología que una organización necesita para operar con orden y crecer con confianza.',
  'Creemos que la tecnología bien hecha se nota poco: los procesos fluyen, la información aparece cuando se necesita y las personas dedican su tiempo a lo que de verdad importa.',
].join('\n\n');

export const MISSION =
  'Proveer soluciones de software factory a la medida, arquitecturas cloud elásticas de alta disponibilidad y consultoría estratégica en transformación digital para el sector empresarial B2B y las pequeñas y medianas empresas de Colombia, garantizando la excelencia en la ingeniería de código, la protección de la propiedad intelectual y el cumplimiento de los acuerdos de niveles de servicio (SLA), logrando que la tecnología se traduzca en rentabilidad y solidez para los clientes.';

export const VISION =
  'Ser reconocida a nivel nacional como una software factory líder en excelencia operativa, control de calidad interno y ciberseguridad avanzada, expandiendo de manera sostenible su planta de personal y consolidando un portafolio diversificado de productos SaaS propios y retainers de soporte técnico corporativo certificados bajo estándares internacionales ISO 9001:2015.';

export const VALUES = [
  {
    name: 'Rigor de ingeniería',
    text: 'Compromiso con la escritura de código limpio, la documentación técnica exhaustiva y el rechazo a soluciones improvisadas que generen deuda técnica acumulada.',
  },
  {
    name: 'Transparencia contractual y financiera',
    text: 'Honestidad en la estimación de hitos de desarrollo, la liquidación de horas de soporte y la aplicación de los presupuestos y flujos de caja.',
  },
  {
    name: 'Blindaje normativo legal',
    text: 'Respeto absoluto a las leyes laborales, tributarias, de protección de datos y de derechos de autor que rigen el ecosistema digital de Colombia.',
  },
  {
    name: 'Mejora continua disciplinada',
    text: 'Mentalidad enfocada en el análisis sistemático de los fallos, la aceptación constructiva de las no conformidades y la búsqueda constante de optimización en los procesos organizacionales.',
  },
] as const;

export const QUALITY_POLICY =
  'En ARZA TECH S.A.S. diseñamos, desarrollamos, implementamos y soportamos soluciones de software a la medida, plataformas SaaS y servicios de consultoría en transformación digital que cumplen los requisitos acordados con nuestros clientes, los requisitos legales y reglamentarios aplicables y nuestros estándares de ingeniería. Nos comprometemos a entregar a tiempo, con código seguro y documentado, a proteger la información y la propiedad intelectual confiada, a gestionar los riesgos y oportunidades de nuestros procesos y a mejorar de manera continua la eficacia del Sistema de Gestión de la Calidad, con un equipo humano competente, en condiciones de trabajo seguras y saludables.';

export const STEPS = [
  { name: 'Entender', text: 'El problema y cómo trabaja hoy su equipo.' },
  { name: 'Diseñar', text: 'La solución, con alcance, fechas y responsables por escrito.' },
  { name: 'Construir', text: 'Por etapas, con avances que usted puede revisar.' },
  { name: 'Poner en marcha', text: 'Con su información y con las personas que la van a usar.' },
  { name: 'Acompañar', text: 'Soporte y mejoras después de la entrega.' },
] as const;
