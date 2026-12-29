import { cva } from 'class-variance-authority';

// Clases del botón, aparte del componente para que también sirvan en páginas del servidor. Las que
// empiezan por «arza-» solo tienen estilo dentro de [data-module] (styles/button.css): fuera de
// ahí, como en la vitrina pública, valen las utilidades.

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,transform] duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'arza-button arza-button-primary bg-action text-action-foreground hover:bg-action-hover',
        secondary: 'arza-button bg-secondary text-secondary-foreground hover:bg-accent',
        outline: 'arza-button border border-input bg-card text-foreground hover:bg-accent',
        ghost: 'arza-button arza-button-ghost text-foreground hover:bg-accent',
        destructive:
          'arza-button arza-button-primary arza-tone-reject bg-destructive text-destructive-foreground hover:opacity-90',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-8 px-3',
        md: 'h-9 px-4',
        lg: 'arza-button-lg h-11 px-6',
        icon: 'arza-button-icon size-9',
      },
      /** Color de la franja: el del módulo, verde para aprobar o rojo para rechazar y eliminar. */
      tone: { module: '', approve: 'arza-tone-approve', reject: 'arza-tone-reject' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);
