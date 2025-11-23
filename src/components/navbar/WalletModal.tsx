import { WalletSelector } from "@aptos-labs/wallet-adapter-ant-design";
import { useWallet } from '@aptos-labs/wallet-adapter-react';
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { fetchAptBalance } from '../../utils/fetchAptBalance';

type Props = {
	onClose: () => void;
	walletName?: string | null;
	address?: string | null;
	balance?: string | null;
};

function shortAddr(a?: string | null) {
	if (!a) return '';
	return `${a.slice(0,6)}...${a.slice(-6)}`;
}

export default function WalletModal({ onClose, walletName, address }: Props) {
	const { network: walletNetwork } = useWallet();

	const [, setRawBalance] = useState<bigint | null>(null);
	const [displayBalance, setDisplayBalance] = useState<string | null>(null);

	useEffect(() => {
		if (!address) {
			setRawBalance(null);
			setDisplayBalance(null);
			return;
		}
		const netName = walletNetwork?.name as unknown as string | undefined;
		if (!netName) {
			console.warn('[WalletModal] walletNetwork?.name missing; cannot fetch balance');
			toast.warning('Network not selected — balance unavailable');
			setDisplayBalance('—');
			setRawBalance(null);
			return;
		}

		let cancelled = false;
		(async () => {
			try {
				setDisplayBalance("Loading...");
				const value = await fetchAptBalance(address, netName);
				if (cancelled) return;
				setRawBalance(value);
				const human = Number(value) / 1e8;
				setDisplayBalance(new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(human) + " APT");
			} catch (e: any) {
				console.error(e);
				if (!cancelled) {
					setDisplayBalance("Error");
					toast.warning('Unable to fetch balance');
				}
			}
		})();
		return () => { cancelled = true; };
	}, [address, walletNetwork?.name]); // watch wallet network only

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
			<div
				className="relative bg-gray-900 rounded-xl shadow-2xl w-full max-w-sm p-0 z-60 border border-white/10"
				style={{ background: 'linear-gradient(to bottom right, rgb(17, 24, 39), rgb(31, 41, 55), rgb(17, 24, 39))' }}
				onClick={e => e.stopPropagation()}
			>
				{/* Modal Header - Compact */}
				<div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-white/5">
					<h2 className="text-sm font-semibold text-white">Wallet</h2>
					<button
						onClick={onClose}
						className="text-gray-400 hover:text-white transition-colors rounded-full p-1 hover:bg-white/10"
						aria-label="Close"
					>
						<svg width="18" height="18" fill="none" viewBox="0 0 24 24">
							<path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M6 6l12 12M6 18L18 6"/>
						</svg>
					</button>
				</div>

				{/* Compact Account Info */}
				<div className="px-4 py-3 space-y-2">
					{/* Wallet Name & Network */}
					<div className="flex items-center justify-between">
						<span className="text-white font-medium text-sm">{walletName ?? 'Wallet'}</span>
						{walletNetwork?.name && (
							<span className="text-[10px] text-gray-200 bg-white/15 px-2 py-0.5 rounded-full font-medium capitalize">
								{String(walletNetwork?.name)}
							</span>
						)}
					</div>

					{/* Address */}
					<div className="bg-white/5 rounded-lg px-3 py-2 border border-white/10">
						<div className="text-[10px] text-gray-400 mb-0.5">Address</div>
						<div className="text-white font-mono text-xs">{shortAddr(address)}</div>
					</div>

					{/* Balance */}
					<div className="bg-white/5 rounded-lg px-3 py-2 border border-white/10">
						<div className="flex items-center justify-between">
							<span className="text-[10px] text-gray-400">Balance</span>
							<span className="text-white font-semibold text-xs">{displayBalance ?? '—'}</span>
						</div>
					</div>
				</div>

				{/* Wallet Selector - Compact */}
				<div className="px-4 pb-3 pt-2 border-t border-white/10">
					<div className="mb-2 text-[10px] text-gray-400 uppercase tracking-wide">Switch Wallet</div>
					<div className="wallet-selector-compact">
						<WalletSelector />
					</div>
				</div>
			</div>
		</div>
	);
}
