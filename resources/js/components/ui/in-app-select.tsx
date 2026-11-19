import React, { useState, useRef, useEffect, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, Check, X } from 'lucide-react';

export interface InAppSelectOption {
    value: string;
    label: string;
    icon?: ReactNode;
    badge?: string;
    description?: string;
}

export interface InAppSelectProps {
    value: string;
    onChange: (value: string) => void;
    options: InAppSelectOption[];
    placeholder?: string;
    searchable?: boolean;
    searchPlaceholder?: string;
    className?: string;
    dropdownClassName?: string;
    size?: 'sm' | 'default' | 'lg';
    disabled?: boolean;
    ariaLabel?: string;
    icon?: ReactNode;
    fullWidth?: boolean;
}

export function InAppSelect({
    value,
    onChange,
    options,
    placeholder = 'Pilih salah satu...',
    searchable,
    searchPlaceholder = 'Cari...',
    className = '',
    dropdownClassName = '',
    size = 'default',
    disabled = false,
    ariaLabel,
    icon,
    fullWidth = false,
}: InAppSelectProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const [dropdownPosition, setDropdownPosition] = useState<{
        top: number;
        left: number;
        width: number;
        placement: 'bottom' | 'top';
    }>({ top: 0, left: 0, width: 0, placement: 'bottom' });

    const triggerRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);

    // Auto-enable search if option count > 5, or if explicitly specified
    const isSearchable = searchable !== undefined ? searchable : options.length > 5;

    // Filter options based on search query
    const filteredOptions = React.useMemo(() => {
        if (!searchQuery.trim()) return options;
        const q = searchQuery.toLowerCase();
        return options.filter((opt) => opt.label.toLowerCase().includes(q));
    }, [options, searchQuery]);

    // Current selected option
    const selectedOption = options.find((opt) => opt.value === value);

    // Position calculation for Portal
    const updatePosition = () => {
        if (!triggerRef.current) return;
        const rect = triggerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;
        const minMenuHeight = 240;

        // If not enough space below and more space above, open upwards
        const placement = spaceBelow < minMenuHeight && spaceAbove > spaceBelow ? 'top' : 'bottom';

        const top = placement === 'bottom' ? rect.bottom + 6 : Math.max(10, rect.top - 6);
        
        // Ensure menu fits horizontally within window bounds
        const preferredWidth = Math.max(rect.width, 200);
        let left = rect.left;
        if (left + preferredWidth > window.innerWidth - 12) {
            left = Math.max(12, window.innerWidth - preferredWidth - 12);
        }

        setDropdownPosition({
            top,
            left,
            width: preferredWidth,
            placement,
        });
    };

    // Open / Close handler
    const toggleOpen = () => {
        if (disabled) return;
        if (!isOpen) {
            updatePosition();
            setSearchQuery('');
            setHighlightedIndex(-1);
            setIsOpen(true);
        } else {
            setIsOpen(false);
        }
    };

    // Close on click outside, window resize, or scroll
    useEffect(() => {
        if (!isOpen) return;

        const handleClickOutside = (e: MouseEvent | TouchEvent) => {
            const target = e.target as Node;
            if (
                triggerRef.current?.contains(target) ||
                dropdownRef.current?.contains(target)
            ) {
                return;
            }
            setIsOpen(false);
        };

        const handleScrollOrResize = (e: Event) => {
            // If scrolling inside the dropdown list itself, do not close or recalculate
            if (dropdownRef.current?.contains(e.target as Node)) {
                return;
            }
            updatePosition();
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('touchstart', handleClickOutside);
        window.addEventListener('scroll', handleScrollOrResize, true);
        window.addEventListener('resize', handleScrollOrResize);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
            window.removeEventListener('scroll', handleScrollOrResize, true);
            window.removeEventListener('resize', handleScrollOrResize);
        };
    }, [isOpen]);

    // Auto-focus search input when opened
    useEffect(() => {
        if (isOpen && isSearchable && searchInputRef.current) {
            // Small timeout to allow portal mounting
            const t = setTimeout(() => {
                searchInputRef.current?.focus();
            }, 50);
            return () => clearTimeout(t);
        }
    }, [isOpen, isSearchable]);

    // Keyboard navigation
    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (!isOpen) {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleOpen();
            }
            return;
        }

        if (e.key === 'Escape') {
            e.preventDefault();
            setIsOpen(false);
            triggerRef.current?.focus();
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setHighlightedIndex((prev) => (prev < filteredOptions.length - 1 ? prev + 1 : 0));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : filteredOptions.length - 1));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
                selectOption(filteredOptions[highlightedIndex].value);
            }
        }
    };

    const selectOption = (optValue: string) => {
        onChange(optValue);
        setIsOpen(false);
        triggerRef.current?.focus();
    };

    // Size variants
    const sizeClasses = {
        sm: 'h-8 px-2.5 text-xs',
        default: 'h-9 px-3 text-xs md:text-sm',
        lg: 'h-10 px-3.5 text-sm',
    }[size];

    return (
        <div className={`relative inline-block ${fullWidth ? 'w-full' : ''}`}>
            <button
                ref={triggerRef}
                type="button"
                disabled={disabled}
                onClick={toggleOpen}
                onKeyDown={handleKeyDown}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                aria-label={ariaLabel || placeholder}
                className={`flex items-center justify-between gap-2 bg-surface text-text border rounded-lg transition-all cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    isOpen ? 'border-accent ring-1 ring-accent/30' : 'border-border hover:border-border-strong'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${sizeClasses} ${
                    fullWidth ? 'w-full' : ''
                } ${className}`}
            >
                <div className="flex items-center gap-2 min-w-0 truncate text-left">
                    {icon && <span className="shrink-0 text-text-2">{icon}</span>}
                    {selectedOption?.icon && <span className="shrink-0">{selectedOption.icon}</span>}
                    <span className={`truncate font-medium ${selectedOption ? 'text-text' : 'text-text-2'}`}>
                        {selectedOption ? selectedOption.label : placeholder}
                    </span>
                    {selectedOption?.badge && (
                        <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-surface-2 text-text-2 border border-border">
                            {selectedOption.badge}
                        </span>
                    )}
                </div>

                <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 text-text-2 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-accent-text' : ''
                    }`}
                />
            </button>

            {/* Portal Dropdown Menu */}
            {isOpen &&
                createPortal(
                    <div
                        ref={dropdownRef}
                        role="listbox"
                        style={{
                            position: 'fixed',
                            top: dropdownPosition.placement === 'bottom' ? `${dropdownPosition.top}px` : 'auto',
                            bottom:
                                dropdownPosition.placement === 'top'
                                    ? `${window.innerHeight - dropdownPosition.top}px`
                                    : 'auto',
                            left: `${dropdownPosition.left}px`,
                            minWidth: `${dropdownPosition.width}px`,
                            maxWidth: 'calc(100vw - 24px)',
                            zIndex: 9999,
                        }}
                        className={`bg-surface border border-border rounded-xl shadow-2xl p-1.5 animate-in fade-in-0 zoom-in-95 duration-150 focus:outline-none ${dropdownClassName}`}
                    >
                        {/* Search Input Box (Synemax Style) */}
                        {isSearchable && (
                            <div className="p-1 mb-1">
                                <div className="relative flex items-center">
                                    <Search className="w-3.5 h-3.5 absolute left-2.5 text-text-3 pointer-events-none" />
                                    <input
                                        ref={searchInputRef}
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        onKeyDown={handleKeyDown}
                                        placeholder={searchPlaceholder}
                                        className="w-full h-8 pl-8 pr-7 text-xs bg-surface-2 border border-border rounded-lg text-text placeholder:text-text-3 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setSearchQuery('')}
                                            className="absolute right-2 text-text-3 hover:text-text p-0.5 rounded"
                                            aria-label="Hapus kata kunci"
                                        >
                                            <X className="w-3 h-3" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Options List */}
                        <div className="max-h-56 overflow-y-auto space-y-0.5 scrollbar-thin">
                            {filteredOptions.length === 0 ? (
                                <div className="py-4 px-3 text-center text-xs text-text-3">
                                    Tidak ada pilihan yang cocok.
                                </div>
                            ) : (
                                filteredOptions.map((opt, index) => {
                                    const isSelected = opt.value === value;
                                    const isHighlighted = index === highlightedIndex;

                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            role="option"
                                            aria-selected={isSelected}
                                            onClick={() => selectOption(opt.value)}
                                            onMouseEnter={() => setHighlightedIndex(index)}
                                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs rounded-lg text-left transition-colors cursor-pointer ${
                                                isSelected
                                                    ? 'bg-accent/10 text-accent-text font-semibold'
                                                    : isHighlighted
                                                    ? 'bg-surface-hover text-text'
                                                    : 'text-text hover:bg-surface-hover'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                                                <div className="min-w-0">
                                                    <p className="truncate">{opt.label}</p>
                                                    {opt.description && (
                                                        <p className="text-[10px] text-text-3 truncate">
                                                            {opt.description}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5 shrink-0">
                                                {opt.badge && (
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-2 text-text-2 border border-border">
                                                        {opt.badge}
                                                    </span>
                                                )}
                                                {isSelected && (
                                                    <Check className="w-3.5 h-3.5 text-accent-text" />
                                                )}
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
}

export default InAppSelect;
