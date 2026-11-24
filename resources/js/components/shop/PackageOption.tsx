import React from 'react';
import { Lock, Clock, CalendarDays, Check } from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import { ProductVariantData } from '@/types/shop';

interface PackageOptionProps {
    variant: ProductVariantData;
    isSelected: boolean;
    isDisabled: boolean;
    disabledReason?: string;
    isLowestDailyRate?: boolean;
    showSavingsBadge?: boolean;
    onSelect: (variant: ProductVariantData) => void;
}

export const PackageOption: React.FC<PackageOptionProps> = ({
    variant,
    isSelected,
    isDisabled,
    disabledReason,
    isLowestDailyRate = false,
    showSavingsBadge = false,
    onSelect,
}) => {
    const isRent = variant.type === 'RENT';
    const DurationIcon = isRent ? Clock : CalendarDays;

    // Calculate daily rate: price / (duration_hours / 24)
    const dailyRate = isRent && variant.duration_hours > 0
        ? Math.round(variant.price / (variant.duration_hours / 24))
        : null;

    return (
        <button
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={isDisabled}
            onClick={() => !isDisabled && onSelect(variant)}
            className={`w-full rounded-xl border text-left px-3 py-2 sm:px-3.5 sm:py-2.5 flex items-center justify-between gap-2.5 transition-all outline-none select-none relative ${
                isDisabled
                    ? 'border-border bg-surface-2 cursor-not-allowed opacity-60'
                    : isSelected
                    ? 'border-accent bg-accent/10 shadow-xs ring-1 ring-accent cursor-pointer'
                    : 'border-border bg-surface hover:bg-surface-hover hover:border-border-strong cursor-pointer'
            }`}
        >
            {/* Left: Radio/Icon + Details */}
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                    isSelected 
                        ? 'border-accent bg-accent text-on-accent' 
                        : 'border-border bg-surface-2 text-text-3'
                }`}>
                    {isSelected ? <Check className="w-3 h-3 stroke-[3]" /> : <DurationIcon className="w-3 h-3" />}
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-xs font-semibold truncate ${isDisabled ? 'text-text-muted' : 'text-text'}`}>
                            {variant.name}
                        </span>
                        {isRent && isLowestDailyRate && showSavingsBadge && !isDisabled && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-accent/15 text-accent-text border border-accent/30 shrink-0">
                                Paling hemat
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-text-muted mt-0.5 flex-wrap">
                        <span>
                            {!variant.duration_hours || variant.duration_hours === 0
                                ? 'Akses Permanen'
                                : variant.duration_hours >= 720
                                ? `${variant.duration_hours / 720} Bulan (${Math.round(variant.duration_hours / 24)} Hari)`
                                : variant.duration_hours >= 24
                                ? `${Math.round(variant.duration_hours / 24)} Hari`
                                : `${variant.duration_hours} Jam`}
                        </span>
                        {dailyRate !== null && !isDisabled && (
                            <>
                                <span className="text-border-strong">&bull;</span>
                                <span className="font-mono text-[10px]">≈ {formatRupiah(dailyRate)}/hari</span>
                            </>
                        )}
                        {isDisabled && disabledReason && (
                            <>
                                <span className="text-border-strong">&bull;</span>
                                <span className="text-danger text-[10px] flex items-center gap-0.5">
                                    <Lock className="w-2.5 h-2.5" /> {disabledReason}
                                </span>
                            </>
                        )}
                    </div>
                    {variant.description && (
                        <p className="text-[10px] text-text-3 line-clamp-1 truncate mt-0.5">
                            {variant.description}
                        </p>
                    )}
                </div>
            </div>

            {/* Right: Price */}
            <div className="shrink-0 text-right pl-2">
                <span className={`font-mono text-sm sm:text-base font-bold tabular-nums block ${
                    isDisabled ? 'text-text-muted' : isSelected ? 'text-accent-text' : 'text-text'
                }`}>
                    {formatRupiah(variant.price)}
                </span>
            </div>
        </button>
    );
};

export default PackageOption;
