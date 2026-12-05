import clsx from "clsx";
import {
	Button,
	DropIndicator,
	type DropItem,
	GridList,
	GridListItem,
	Input,
	isTextDropItem,
	Label,
	TextField,
	useDragAndDrop,
} from "react-aria-components";
import { iconFor } from "../../icons/iconIds";
import type { Icons } from "../../storage/icons";
import type { DraftColumn, DraftLink, MoveTarget } from "./editorState";
import IconPreview from "./iconPreview";
import styles from "./options.module.css";

/** Links dragged between columns carry this type, so drops from anywhere else are ignored. */
const linkDragType = "application/x-spurs-link";
/** Ties a drag to this page, so a link dragged from another options tab isn't moved here. */
const pageId = crypto.randomUUID();

interface DraggedLink {
	page: string;
	key: string;
}

async function readKeys(items: DropItem[]): Promise<string[]> {
	const keys: string[] = [];
	for (const item of items) {
		if (!isTextDropItem(item) || !item.types.has(linkDragType)) {
			continue;
		}
		try {
			const dragged = JSON.parse(await item.getText(linkDragType)) as Partial<DraggedLink>;
			if (dragged.page === pageId && typeof dragged.key === "string") {
				keys.push(dragged.key);
			}
		} catch {
			// Not one of ours.
		}
	}
	return keys;
}

function hostOf(href: string): string {
	try {
		return new URL(href).hostname.replace(/^www\./, "");
	} catch {
		return href;
	}
}

export interface ColumnEditorProps {
	column: DraftColumn;
	index: number;
	icons: Icons;
	/** Only the first two columns show on the new tab page; later ones can be removed. */
	isExtra: boolean;
	onTitleChange: (title: string) => void;
	onMove: (keys: string[], target: MoveTarget) => void;
	onEdit: (link: DraftLink) => void;
	onRemove: (link: DraftLink) => void;
	onAdd: () => void;
	onRemoveColumn: () => void;
}

export default function ColumnEditor({
	column,
	index,
	icons,
	isExtra,
	onTitleChange,
	onMove,
	onEdit,
	onRemove,
	onAdd,
	onRemoveColumn,
}: ColumnEditorProps) {
	const titleLabel = `Column ${index + 1} title`;
	const listLabel = `${column.title.trim() || `Column ${index + 1}`} links`;

	const { dragAndDropHooks } = useDragAndDrop<DraftLink>({
		getItems: (_keys, items) =>
			items.map((link) => ({
				[linkDragType]: JSON.stringify({ page: pageId, key: link.key } satisfies DraggedLink),
				"text/plain": `${link.text} ${link.href}`,
			})),
		acceptedDragTypes: [linkDragType],
		getDropOperation: (target) => (target.type === "item" && target.dropPosition === "on" ? "cancel" : "move"),
		onReorder: (event) => {
			onMove(
				[...event.keys].map(String),
				event.target.dropPosition === "on"
					? { columnKey: column.key }
					: { columnKey: column.key, key: String(event.target.key), dropPosition: event.target.dropPosition },
			);
		},
		onInsert: async (event) => {
			const keys = await readKeys(event.items);
			const { key, dropPosition } = event.target;
			onMove(
				keys,
				dropPosition === "on" ? { columnKey: column.key } : { columnKey: column.key, key: String(key), dropPosition },
			);
		},
		onRootDrop: async (event) => {
			onMove(await readKeys(event.items), { columnKey: column.key });
		},
		renderDropIndicator: (target) => <DropIndicator target={target} className={clsx(styles.dropIndicator)} />,
	});

	return (
		<section className={clsx(styles.column)} aria-label={`Column ${index + 1}`}>
			<div className={clsx(styles.columnHeader)}>
				<TextField className={clsx(styles.field)} value={column.title} onChange={onTitleChange}>
					<Label className={clsx(styles.label)}>{titleLabel}</Label>
					<Input className={clsx(styles.input)} />
				</TextField>
				{isExtra && (
					<Button className={clsx(styles.button, styles.quiet)} onPress={onRemoveColumn}>
						Remove column
					</Button>
				)}
			</div>

			<GridList
				aria-label={listLabel}
				className={clsx(styles.list)}
				items={column.links}
				dragAndDropHooks={dragAndDropHooks}
				onAction={(key) => {
					const link = column.links.find((candidate) => candidate.key === key);
					if (link) {
						onEdit(link);
					}
				}}
				renderEmptyState={() => <p className={clsx(styles.empty)}>No links yet. Add one, or drag one here.</p>}
			>
				{(link) => {
					const name = link.text || "Untitled link";
					return (
						<GridListItem id={link.key} textValue={name} className={clsx(styles.row)}>
							<Button slot="drag" className={clsx(styles.handle)} aria-label={`Move ${name}`}>
								<svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true" focusable="false">
									<circle cx="2" cy="2" r="1.5" />
									<circle cx="8" cy="2" r="1.5" />
									<circle cx="2" cy="8" r="1.5" />
									<circle cx="8" cy="8" r="1.5" />
									<circle cx="2" cy="14" r="1.5" />
									<circle cx="8" cy="14" r="1.5" />
								</svg>
							</Button>
							<IconPreview src={iconFor(icons, link)} text={link.text} />
							<span className={clsx(styles.rowText)}>
								<span className={clsx(styles.rowName)}>{name}</span>
								<span className={clsx(styles.rowHost)}>
									{hostOf(link.href)}
									{link.subLinks.length > 0 &&
										` · ${link.subLinks.length} sub-link${link.subLinks.length === 1 ? "" : "s"}`}
								</span>
							</span>
							<Button
								className={clsx(styles.button, styles.quiet)}
								onPress={() => onEdit(link)}
								aria-label={`Edit ${name}`}
							>
								Edit
							</Button>
							<Button
								className={clsx(styles.button, styles.quiet)}
								onPress={() => onRemove(link)}
								aria-label={`Remove ${name}`}
							>
								Remove
							</Button>
						</GridListItem>
					);
				}}
			</GridList>

			<Button className={clsx(styles.button, styles.add)} onPress={onAdd}>
				Add a link
			</Button>
		</section>
	);
}
