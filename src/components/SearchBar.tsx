import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { BadgeCheck, Loader2, Search, X } from 'lucide-react';
import type { RobloxSearchSuggestion } from '../types/roblox';
import { SafeImage } from './SafeImage';

interface SearchBarProps {
  inputRef: RefObject<HTMLInputElement | null>;
  initialValue?: string;
  isLoadingProfile: boolean;
  onSelectUser: (query: string, userId?: number) => void;
}

export function SearchBar({
  inputRef,
  initialValue = '',
  isLoadingProfile,
  onSelectUser,
}: SearchBarProps) {
  const [value, setValue] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<RobloxSearchSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searchError, setSearchError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = value.trim().replace(/^@+/, '');
    if (trimmed.length < 2 || /^\d+$/.test(trimmed)) {
      setSuggestions([]);
      setIsSearching(false);
      setSearchError(null);
      return;
    }

    const currentRequest = ++requestIdRef.current;
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const res = await fetch(`/api/roblox/search?q=${encodeURIComponent(trimmed)}`);
        const data = (await res.json()) as {
          results?: RobloxSearchSuggestion[];
          error?: string;
        };
        if (currentRequest !== requestIdRef.current) return;
        if (!res.ok) {
          setSuggestions([]);
          setSearchError(data.error ?? 'Erro ao buscar sugestões.');
          return;
        }
        setSuggestions(data.results ?? []);
        setActiveIndex(-1);
      } catch {
        if (currentRequest !== requestIdRef.current) return;
        setSuggestions([]);
      } finally {
        if (currentRequest === requestIdRef.current) {
          setIsSearching(false);
        }
      }
    }, 260);

    return () => {
      window.clearTimeout(timer);
    };
  }, [value]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const cleaned = value.trim().replace(/^@+/, '');
    if (!cleaned) {
      inputRef.current?.focus();
      return;
    }

    if (isOpen && activeIndex >= 0 && suggestions[activeIndex]) {
      const selected = suggestions[activeIndex];
      setValue(selected.name);
      setIsOpen(false);
      setActiveIndex(-1);
      onSelectUser(selected.name, selected.id);
      return;
    }

    setIsOpen(false);
    setActiveIndex(-1);
    onSelectUser(cleaned);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!isOpen || suggestions.length === 0) {
      if (event.key === 'ArrowDown' && suggestions.length > 0) {
        setIsOpen(true);
        setActiveIndex(0);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (event.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  }

  function handleSuggestionClick(suggestion: RobloxSearchSuggestion) {
    setValue(suggestion.name);
    setIsOpen(false);
    setActiveIndex(-1);
    onSelectUser(suggestion.name, suggestion.id);
  }

  const showDropdown =
    isOpen &&
    value.trim().replace(/^@+/, '').length >= 2 &&
    (isSearching || suggestions.length > 0 || Boolean(searchError));

  return (
    <div ref={containerRef} className="relative w-full max-w-2xl mx-auto">
      <form
        onSubmit={handleSubmit}
        role="search"
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-2xl bg-white border border-slate-300/90 focus-within:border-[#2563EB] focus-within:ring-4 focus-within:ring-[#2563EB]/12 transition-all shadow-[0_8px_30px_rgba(15,23,42,0.06)]"
      >
        <div className="flex items-center flex-1 min-w-0 pl-3 pr-1">
          <Search className="h-5 w-5 text-slate-400 shrink-0 mr-3" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={value}
            onFocus={() => setIsOpen(true)}
            onChange={(event) => {
              setValue(event.target.value);
              setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Digite o nick ou ID do Roblox (ex: Builderman)"
            aria-label="Pesquisar nick ou ID de usuário do Roblox"
            aria-autocomplete="list"
            aria-expanded={showDropdown}
            autoComplete="off"
            spellCheck={false}
            className="w-full py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none min-w-0"
          />
          {value && (
            <button
              type="button"
              onClick={() => {
                setValue('');
                setSuggestions([]);
                setSearchError(null);
                inputRef.current?.focus();
              }}
              aria-label="Limpar pesquisa"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={isLoadingProfile}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 disabled:opacity-65 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
        >
          {isLoadingProfile ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Buscando...</span>
            </>
          ) : (
            <span>Buscar perfil</span>
          )}
        </button>
      </form>

      {showDropdown && (
        <div
          role="listbox"
          aria-label="Sugestões de perfis do Roblox"
          className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-[0_18px_40px_rgba(15,23,42,0.12)]"
        >
          {isSearching && suggestions.length === 0 && (
            <div className="flex items-center gap-3 px-4 py-4 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" aria-hidden="true" />
              <span>Procurando usuários no Roblox...</span>
            </div>
          )}

          {searchError && !isSearching && (
            <div className="px-4 py-3 text-sm text-red-700">{searchError}</div>
          )}

          {suggestions.length > 0 && (
            <ul className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto">
              {suggestions.map((suggestion, index) => {
                const isActive = index === activeIndex;
                return (
                  <li key={suggestion.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => handleSuggestionClick(suggestion)}
                      className={`w-full flex items-center gap-3.5 px-4 py-3 text-left transition-colors cursor-pointer ${
                        isActive ? 'bg-[#EFF6FF]' : 'hover:bg-slate-50'
                      }`}
                    >
                      <SafeImage
                        src={suggestion.headshotUrl}
                        alt={`Avatar de ${suggestion.displayName}`}
                        fallbackText={suggestion.displayName}
                        className="h-10 w-10 rounded-full object-cover bg-slate-100 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-sm text-slate-900 truncate">
                            {suggestion.displayName}
                          </span>
                          {suggestion.hasVerifiedBadge && (
                            <BadgeCheck
                              className="h-4 w-4 text-[#2563EB] shrink-0"
                              aria-label="Conta verificada"
                            />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
                          <span>@{suggestion.name}</span>
                          {suggestion.previousUsernames.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">
                                Antes: {suggestion.previousUsernames[0]}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-xs text-slate-400 shrink-0">
                        ID {suggestion.id}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
