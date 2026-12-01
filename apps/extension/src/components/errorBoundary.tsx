import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
	children: ReactNode;
	/** Rendered instead of the children after they throw. `reset` renders them again. */
	fallback: (reset: () => void) => ReactNode;
}

interface ErrorBoundaryState {
	hasError: boolean;
}

/** Keeps one card's failure from blanking the whole page. */
export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
	override state: ErrorBoundaryState = { hasError: false };

	static getDerivedStateFromError(): ErrorBoundaryState {
		return { hasError: true };
	}

	override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
		console.error("A card failed to render", error, errorInfo.componentStack);
	}

	reset = (): void => {
		this.setState({ hasError: false });
	};

	override render(): ReactNode {
		if (this.state.hasError) {
			return this.props.fallback(this.reset);
		}
		return this.props.children;
	}
}
