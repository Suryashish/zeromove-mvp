import { useWallet } from "@aptos-labs/wallet-adapter-react";
// import { Network } from "@aptos-labs/ts-sdk";

type Props = {
	walletName?: string | null;
	address?: string | null;
	onClick?: () => void;
};

function shortAddr(a?: string | null) {
	if (!a) return '';
	return `${a.slice(0,6)}...${a.slice(-6)}`;
}

export default function UserCard({ walletName, address, onClick }: Props) {
    const { network: walletNetwork } = useWallet();

	// use only wallet.icon from adapter; no fallback icons
	// const avatar = wallet?.icon
	// 	? (typeof wallet.icon === 'string'
	// 		? <img src={wallet.icon} alt={walletName ?? 'wallet'} className="w-6 h-6 object-contain" />
	// 		: wallet.icon)
	// 	: null;

	return (
		<button
			onClick={onClick}
			className="flex items-center gap-2 px-2.5 py-1.5 bg-white/10 hover:bg-white/15 transition-all duration-200 min-w-[180px] max-w-[280px] border border-white/10 shadow-lg hover:shadow-xl"
			title={walletName || 'Wallet'}
			style={{ borderRadius: 10 }}
		>
			{/* Icon */}
			{/* <div className="flex items-center justify-center w-6 h-6 shrink-0">
				<div className="w-6 h-6 rounded-full flex items-center justify-center overflow-hidden bg-transparent">
					{avatar}
				</div>
			</div> */}

			{/* Address (center) */}
			<div className="flex-1 min-w-0 flex items-center">
				<span className="text-xs text-white font-mono truncate">{shortAddr(address)}</span>
			</div>

			{/* Network badge */}
			<div className="shrink-0 flex items-center">
				<span className="text-[10px] text-gray-200 bg-white/15 px-1.5 py-0.5 rounded font-medium capitalize leading-none">
					{walletNetwork?.name ? String(walletNetwork.name) : 'unknown'}
				</span>
			</div>
		</button>
	);
}
