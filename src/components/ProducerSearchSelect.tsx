import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { ProducerItem } from '../types/romaneio';

interface ProducerSearchSelectProps {
  id: string;
  producers: ProducerItem[];
  value: string;
  fallbackName?: string;
  onChange: (producerId: string) => void;
  minHeightClass?: string;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function ProducerSearchSelect({
  id,
  producers,
  value,
  fallbackName,
  onChange,
  minHeightClass = 'min-h-[44px]',
}: ProducerSearchSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedProducer = producers.find((p) => p.id === value);
  const displayLabel = selectedProducer
    ? selectedProducer.code
      ? `${selectedProducer.name} (${selectedProducer.code})`
      : selectedProducer.name
    : value && fallbackName
      ? fallbackName
      : '';

  const filteredProducers = useMemo(() => {
    const q = normalizeText(searchQuery);
    if (!q) return producers;

    const startsWithMatches: ProducerItem[] = [];
    const containsMatches: ProducerItem[] = [];

    for (const producer of producers) {
      const nameNorm = normalizeText(producer.name);
      const codeNorm = normalizeText(producer.code || '');
      if (nameNorm.startsWith(q) || codeNorm.startsWith(q)) {
        startsWithMatches.push(producer);
      } else if (nameNorm.includes(q) || codeNorm.includes(q)) {
        containsMatches.push(producer);
      }
    }

    return [...startsWithMatches, ...containsMatches];
  }, [producers, searchQuery]);

  useEffect(() => {
    if (!isOpen) return;

    const rafId = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const openDropdown = () => {
    setSearchQuery('');
    setHighlightedIndex(0);
    setIsOpen(true);
  };

  const handleSelect = (producerId: string) => {
    onChange(producerId);
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (filteredProducers.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % filteredProducers.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (filteredProducers.length > 0) {
        setHighlightedIndex((prev) =>
          prev === 0 ? filteredProducers.length - 1 : prev - 1,
        );
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = filteredProducers[highlightedIndex];
      if (target) {
        handleSelect(target.id);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          if (isOpen) {
            setIsOpen(false);
          } else {
            openDropdown();
          }
        }}
        className={`w-full ${minHeightClass} rounded-xl border border-[#CEDAD3] bg-white px-3 text-left text-sm flex items-center justify-between gap-2 transition-colors focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15 cursor-pointer`}
      >
        <span
          className={`truncate ${
            displayLabel ? 'text-[#112218]' : 'text-[#5C7366]'
          }`}
        >
          {displayLabel ||
            (producers.length === 0
              ? 'Nenhum produtor cadastrado'
              : 'Clique para pesquisar ou selecionar o produtor')}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#5C7366] transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 rounded-xl border border-[#CEDAD3] bg-white shadow-lg overflow-hidden">
          <div className="p-2 border-b border-[#EEF2EF] bg-[#F6F8F7]">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#5C7366]" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Digite a letra ou nome do produtor..."
                className="w-full min-h-[38px] rounded-lg border border-[#CEDAD3] bg-white pl-8 pr-8 text-xs text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setHighlightedIndex(0);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Limpar busca"
                  className="absolute right-2 text-[#5C7366] hover:text-[#112218] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <ul
            role="listbox"
            className="max-h-56 overflow-y-auto divide-y divide-[#F2F5F3]"
          >
            {producers.length === 0 ? (
              <li className="px-3.5 py-4 text-center text-xs text-[#5C7366]">
                Nenhum produtor cadastrado ainda.
              </li>
            ) : filteredProducers.length === 0 ? (
              <li className="px-3.5 py-4 text-center text-xs text-[#5C7366]">
                Nenhum produtor encontrado para "{searchQuery}".
              </li>
            ) : (
              filteredProducers.map((producer, idx) => {
                const isSelected = producer.id === value;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <li key={producer.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelect(producer.id)}
                      className={`w-full px-3.5 py-2.5 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#005221]/8 text-[#00421C] font-semibold'
                          : isHighlighted
                            ? 'bg-[#F6F8F7] text-[#112218]'
                            : 'text-[#112218] hover:bg-[#F6F8F7]'
                      }`}
                    >
                      <span className="truncate">
                        {producer.name}
                        {producer.code ? (
                          <span className="ml-1.5 font-mono text-[11px] text-[#5C7366]">
                            ({producer.code})
                          </span>
                        ) : null}
                      </span>
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#005221]" />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
