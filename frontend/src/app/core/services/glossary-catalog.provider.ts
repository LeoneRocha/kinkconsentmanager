import { inject, InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { GlossaryCatalogSchema } from '../models/glossary.model';
import { StaticJsonGlossaryProvider } from './static-json-glossary.provider';

/**
 * Contrato de provedor de catálogo do Glossário.
 * Fase 1 usa `StaticJsonGlossaryProvider`; Fase 2 poderá plugar `ApiGlossaryProvider` sem alterar a UI.
 */
export interface GlossaryCatalogProvider {
  loadCatalog(): Observable<GlossaryCatalogSchema>;
}

/** Token de injeção do provedor ativo do catálogo do Glossário. */
export const GLOSSARY_CATALOG_PROVIDER = new InjectionToken<GlossaryCatalogProvider>(
  'GLOSSARY_CATALOG_PROVIDER',
  {
    providedIn: 'root',
    factory: () => inject(StaticJsonGlossaryProvider),
  },
);
