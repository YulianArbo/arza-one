'use client';

import {
  kbAudienceSchema,
  kbCategorySchema,
  kbStatusSchema,
  type KbArticleSummary,
} from '@arza/contracts';
import { Badge, Button, EmptyState, FormField, Pager, SelectField, useCursorTrail } from '@arza/ui';
import { BookOpen } from 'lucide-react';
import Link from 'next/link';
import { useState, type JSX, type SubmitEvent } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { SearchResults, useSearchFirst } from '../../components/search-first';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { optionsOf } from '../crm/labels';
import { HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { useKbArticles } from './care-queries';
import { KB_AUDIENCES, KB_CATEGORIES, KB_STATUS_TONES, KB_STATUSES, SERVICE_PATHS } from './labels';

// Base de conocimiento (B29): artículos de ayuda para el equipo y para los clientes. Todos leen lo
// publicado; Servicio al cliente ve también borradores y archivados, y escribe.

interface Filters {
  readonly q: string;
  readonly category: string;
  readonly audience: string;
  readonly status: string;
}

const START: Filters = { q: '', category: '', audience: '', status: '' };

function articleRow(article: KbArticleSummary): HrRow {
  return {
    title: article.title,
    detail: `${KB_CATEGORIES[article.category]} · ${KB_AUDIENCES[article.audience]}`,
    status:
      article.status === 'published' ? null : (
        <Badge tone={KB_STATUS_TONES[article.status]}>{KB_STATUSES[article.status]}</Badge>
      ),
    content: (
      <>
        <p>{article.summary}</p>
        <p className="text-muted-foreground">
          Actualizado el {formatDate(article.updated_at.slice(0, 10))}
        </p>
        <RowActions>
          <OpenRecord href={SERVICE_PATHS.article(article.id)} label="Leer el artículo" />
        </RowActions>
      </>
    ),
  };
}

type Change = (event: { target: { value: string } }) => void;

function FilterSelects(props: {
  readonly manage: boolean;
  readonly values: Filters;
  readonly select: (key: keyof Filters) => Change;
}): JSX.Element {
  const { values, select } = props;
  return (
    <>
      <SelectField
        id="kb-tema"
        label="Tema"
        required={false}
        options={optionsOf(kbCategorySchema.options, KB_CATEGORIES, 'Todos')}
        value={values.category}
        onChange={select('category')}
      />
      <SelectField
        id="kb-publico"
        label="Para"
        required={false}
        options={optionsOf(kbAudienceSchema.options, KB_AUDIENCES, 'Todos')}
        value={values.audience}
        onChange={select('audience')}
      />
      {props.manage ? (
        <SelectField
          id="kb-estado"
          label="Estado"
          required={false}
          options={optionsOf(kbStatusSchema.options, KB_STATUSES, 'Todos')}
          value={values.status}
          onChange={select('status')}
        />
      ) : (
        <span />
      )}
    </>
  );
}

function SearchForm(props: {
  readonly manage: boolean;
  readonly onApply: (f: Filters) => void;
}): JSX.Element {
  const [values, setValues] = useState(START);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    props.onApply(values);
  };
  const select =
    (key: keyof Filters): Change =>
    (event) => {
      setValues({ ...values, [key]: event.target.value });
    };
  return (
    <form
      onSubmit={submit}
      role="search"
      className="grid gap-3 sm:grid-cols-2 sm:items-end xl:grid-cols-[minmax(0,1fr)_12rem_10rem_10rem_auto]"
    >
      <FormField
        id="kb-buscar"
        label="Buscar en los artículos"
        required={false}
        value={values.q}
        onChange={select('q')}
      />
      <FilterSelects manage={props.manage} values={values} select={select} />
      <Button type="submit" variant="outline" className="justify-self-start">
        Buscar
      </Button>
    </form>
  );
}

function Results({ filters }: { readonly filters: Filters }): JSX.Element {
  const trail = useCursorTrail();
  const page = useKbArticles({ ...filters, cursor: trail.cursor, limit: '20' });
  return (
    <QueryState query={page} loadingLabel="Cargando los artículos">
      {(data) =>
        data.data.length === 0 ? (
          <EmptyState
            icon={<BookOpen />}
            title="No hay artículos"
            description="Cambie la búsqueda o el tema."
          />
        ) : (
          <>
            <HrRows
              label="Artículos"
              items={data.data}
              empty=""
              keyOf={(article) => article.id}
              rowOf={articleRow}
            />
            <Pager page={data} {...trail.pager} />
          </>
        )
      }
    </QueryState>
  );
}

export function KnowledgeList(): JSX.Element {
  const { can } = usePermissions();
  const manage = can('service.kb.manage');
  const search = useSearchFirst<Filters>(2);
  const create = manage ? (
    <Button asChild>
      <Link href={SERVICE_PATHS.articleCreate}>Escribir un artículo</Link>
    </Button>
  ) : null;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Base de conocimiento"
        description="Respuestas a las preguntas frecuentes y guías de uso, para el equipo y para los clientes."
      />
      <ListToolbar action={create}>
        <SearchForm manage={manage} onApply={search.search} />
      </ListToolbar>
      <SearchResults search={search}>{(filters) => <Results filters={filters} />}</SearchResults>
    </div>
  );
}
