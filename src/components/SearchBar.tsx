import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { BadgeCheck, Loader2, Search, X } from 'lucide-react';
import type { RobloxSearchSuggestion } from '../types/roblox';
import { SafeImage } from './SafeImage';

interface SearchBarProps {
  inputRef: RefObject<HTMLInputElement | null>;
  initialValue?: string;
  isLoadingProfile: boolean;
  onSelectUser: (query: string, userId?: number) => void;
  variant?: 'default' | 'tactical';
}

export function SearchBar({
  inputRef,
  initialValue = '',
  isLoadingProfile,
  onSelectUser,
  variant = 'default',
}: SearchBarProps) {
  const [value, setValue] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<RobloxSearchSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasFetchedOnce, setHasFetchedOnce] = useState(false);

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
    if (!isOpen && value.trim().length === 0) return;

    const trimmed = value.trim().replace(/^@+/, '');
    const currentRequest = ++requestIdRef.current;
    const delay = trimmed.length === 0 ? 0 : 200;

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
          setSearchError(data.error ?? 'Erro ao buscar integrantes do grupo.');
          return;
        }
        setSuggestions(data.results ?? []);
        setHasFetchedOnce(true);
        setActiveIndex(-1);
      } catch {
        if (currentRequest !== requestIdRef.current) return;
        setSuggestions([]);
      } finally {
        if (currentRequest === requestIdRef.current) {
          setIsSearching(false);
        }
      }
    }, delay);

    return () => {
      window.clearTimeout(timer);
    };
  }, [value, isOpen]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const cleaned = value.trim().replace(/^@+/, '');
    if (!cleaned) {
      inputRef.current?.focus();
      setIsOpen(true);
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

  const trimmedValue = value.trim().replace(/^@+/, '');
  const showEmptyNotice =
    !isSearching && !searchError && hasFetchedOnce && suggestions.length === 0 && trimmedValue.length > 0;
  const showDropdown =
    isOpen && (isSearching || suggestions.length > 0 || Boolean(searchError) || showEmptyNotice);

  const isTactical = variant === 'tactical';

  return (
    <div
      ref={containerRef}
      className={`relative w-full mx-auto ${isTactical ? 'max-w-[460px]' : 'max-w-2xl'}`}
    >
      {isTactical ? (
        <form
          onSubmit={handleSubmit}
          role="search"
          className="eb-tactical-search-glow flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#101C12]/82 backdrop-blur-sm border border-[#72EB8B]/80 focus-within:border-[#9AF5AC] transition-all"
        >
          <Search className="h-[18px] w-[18px] text-[#9EB5A2] shrink-0" aria-hidden="true" />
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
            placeholder="Pesquisar..."
            aria-label="Digite o nick do militar"
            aria-autocomplete="list"
            aria-expanded={showDropdown}
            autoComplete="off"
            spellCheck={false}
            className="w-full py-1.5 text-[15px] text-white placeholder:text-[#9AB09D] bg-transparent focus:outline-none min-w-0"
          />
          {value && (
            <button
              type="button"
              onClick={() => {
                setValue('');
                setSearchError(null);
                inputRef.current?.focus();
              }}
              aria-label="Limpar pesquisa"
              className="p-1.5 rounded-lg text-[#9EB5A2] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="submit"
            disabled={isLoadingProfile}
            aria-label="Pesquisar militar"
            className="h-9 w-9 rounded-lg bg-[#28382A]/95 border border-[#5B755E]/55 text-white hover:bg-[#334A36] hover:border-[#7BE691]/70 flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:opacity-60"
          >
            {isLoadingProfile ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#9AF5AC]" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </form>
      ) : (
        <form
          onSubmit={handleSubmit}
          role="search"
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-2xl bg-white border border-[#C9A227]/40 focus-within:border-[#C9A227] focus-within:ring-4 focus-within:ring-[#C9A227]/20 transition-all shadow-[0_14px_40px_rgba(0,0,0,0.28)]"
        >
          <div className="flex items-center flex-1 min-w-0 pl-3 pr-1">
            <Search className="h-5 w-5 text-[#49614C] shrink-0 mr-3" aria-hidden="true" />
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
              placeholder="Digite o nick de um integrante do grupo..."
              aria-label="Pesquisar integrante do grupo Exército Brasileiro do SIT"
              aria-autocomplete="list"
              aria-expanded={showDropdown}
              autoComplete="off"
              spellCheck={false}
              className="w-full py-2.5 text-[15px] text-[#142016] placeholder:text-[#6E7D70] bg-transparent focus:outline-none min-w-0"
            />
            {value && (
              <button
                type="button"
                onClick={() => {
                  setValue('');
                  setSearchError(null);
                  inputRef.current?.focus();
                }}
                aria-label="Limpar pesquisa"
                className="p-2 rounded-lg text-slate-400 hover:text-[#142016] hover:bg-[#F2F4EF] transition-colors cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoadingProfile}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#244729] text-white text-sm font-semibold hover:bg-[#1B371F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] focus-visible:ring-offset-2 disabled:opacity-65 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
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
      )}

      {showDropdown && (
        <div
          role="listbox"
          aria-label="Integrantes do grupo Exército Brasileiro do SIT"
          className={`absolute left-0 right-0 top-[calc(100%+8px)] z-30 rounded-xl overflow-hidden text-left backdrop-blur-md ${
            isTactical
              ? 'border border-[#6EE587]/45 bg-[#101C12]/95 shadow-[0_20px_48px_rgba(0,0,0,0.65)]'
              : 'border border-[#D5DBC9] bg-white shadow-[0_20px_48px_rgba(15,26,17,0.22)] rounded-2xl'
          }`}
        >
          {isSearching && suggestions.length === 0 && (
            <div
              className={`flex items-center gap-3 px-4 py-4 text-sm ${
                isTactical ? 'text-[#C6D6C8]' : 'text-[#4A5A4C]'
              }`}
            >
              <Loader2
                className={`h-4 w-4 animate-spin ${
                  isTactical ? 'text-[#72EB8B]' : 'text-[#244729]'
                }`}
                aria-hidden="true"
              />
              <span>Consultando integrantes do grupo...</span>
            </div>
          )}

          {searchError && !isSearching && (
            <div className={`px-4 py-3 text-sm ${isTactical ? 'text-red-300' : 'text-red-700'}`}>
              {searchError}
            </div>
          )}

          {showEmptyNotice && (
            <div
              className={`px-4 py-4 text-sm ${isTactical ? 'text-[#C6D6C8]' : 'text-[#4A5A4C]'}`}
            >
              Nenhum integrante chamado{' '}
              <strong className={isTactical ? 'text-white' : 'text-[#142016]'}>
                "{trimmedValue}"
              </strong>{' '}
              encontrado no grupo 395546669.
            </div>
          )}

          {suggestions.length > 0 && (
            <ul
              className={`divide-y max-h-[320px] overflow-y-auto ${
                isTactical ? 'divide-white/10' : 'divide-[#ECEFE8]'
              }`}
            >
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
                        isTactical
                          ? isActive
                            ? 'bg-[#203824]'
                            : 'hover:bg-[#192D1D]'
                          : isActive
                            ? 'bg-[#EEF3EA]'
                            : 'hover:bg-[#F6F8F4]'
                      }`}
                    >
                      <SafeImage
                        src={suggestion.headshotUrl}
                        alt={`Avatar de ${suggestion.displayName}`}
                        fallbackText={suggestion.displayName}
                        className={`h-10 w-10 rounded-full object-cover shrink-0 ${
                          isTactical ? 'bg-[#1F3423] ring-1 ring-[#C9A227]/45' : 'bg-[#ECEFE8]'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`font-semibold text-sm truncate ${
                              isTactical ? 'text-white' : 'text-[#142016]'
                            }`}
                          >
                            {suggestion.displayName}
                          </span>
                          {suggestion.hasVerifiedBadge && (
                            <BadgeCheck
                              className={`h-4 w-4 shrink-0 ${
                                isTactical ? 'text-[#72EB8B]' : 'text-[#244729]'
                              }`}
                              aria-label="Conta verificada"
                            />
                          )}
                        </div>
                        <div
                          className={`flex items-center gap-1.5 text-xs truncate ${
                            isTactical ? 'text-[#9FB5A2]' : 'text-[#5B6B5D]'
                          }`}
                        >
                          <span>@{suggestion.name}</span>
                          {suggestion.roleName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-medium truncate ${
                                  isTactical ? 'text-[#E8CC6C]' : 'text-[#244729]'
                                }`}
                              >
                                {suggestion.roleName}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <span
                        className={`font-mono tabular-nums text-xs shrink-0 ${
                          isTactical ? 'text-[#849D88]' : 'text-[#7B8A7D]'
                        }`}
                      >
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
