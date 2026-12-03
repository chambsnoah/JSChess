// Drag-and-drop for pieces, layered on top of the click-to-move handlers in gui.js.
// A press that moves less than DRAG_THRESHOLD pixels is left alone and stays a click.

var DRAG_THRESHOLD = 4;
var Drag = {
	el: null,          // piece being pressed / dragged
	pointerId: null,
	startX: 0, startY: 0,         // client coords of the press
	startPageX: 0, startPageY: 0, // page coords of the press (for ClickedSquare)
	active: false,     // true once the pointer has moved past the threshold
	justDropped: false // swallows the click that follows a drop
};

$(document).on('pointerdown', '.Piece', function (e) {
	var ev = e.originalEvent;
	if (ev.button !== 0 || Drag.el) return;
	ev.preventDefault(); // no native image drag or text selection; click still fires
	Drag.el = this;
	Drag.pointerId = ev.pointerId;
	Drag.startX = ev.clientX;
	Drag.startY = ev.clientY;
	Drag.startPageX = ev.pageX;
	Drag.startPageY = ev.pageY;
	Drag.active = false;
	try { this.setPointerCapture(ev.pointerId); } catch (err) { /* moves are tracked on document anyway */ }
});

document.addEventListener('pointermove', function (ev) {
	if (!Drag.el || ev.pointerId !== Drag.pointerId) return;
	if (!Drag.active) {
		if (Math.abs(ev.clientX - Drag.startX) + Math.abs(ev.clientY - Drag.startY) < DRAG_THRESHOLD) return;
		StartDrag();
	}
	FollowPointer(ev);
});

document.addEventListener('pointerup', function (ev) {
	if (!Drag.el || ev.pointerId !== Drag.pointerId) return;
	var el = Drag.el;
	var wasActive = Drag.active;
	Drag.el = null;
	Drag.active = false;
	if (!wasActive) return; // a plain click: gui.js handles it

	Drag.justDropped = true;
	setTimeout(function () { Drag.justDropped = false; }, 0);
	EndDragVisuals(el);

	var before = GameBoard.hisPly;
	var from = UserMove.from;
	if (PointerSquareIndex(ev) == null) {
		CancelSelection();
	} else {
		var to = ClickedSquare(ev.pageX, ev.pageY);
		if (to == from) {
			// dropped back where it started: keep it selected so it can still be clicked to a square
			UserMove.to = SQUARES.NO_SQ;
		} else {
			UserMove.to = to;
			SkipSlide = true;
			try { MakeUserMove(true); } finally { SkipSlide = false; }
		}
	}

	if (GameBoard.hisPly > before) {
		// the move was made and gui.js already put the piece on its new square
		el.style.transform = '';
		el.style.zIndex = '';
	} else {
		SnapBack(el);
	}
});

document.addEventListener('pointercancel', function (ev) {
	if (!Drag.el || ev.pointerId !== Drag.pointerId) return;
	var el = Drag.el;
	var wasActive = Drag.active;
	Drag.el = null;
	Drag.active = false;
	if (wasActive) {
		EndDragVisuals(el);
		CancelSelection();
		SnapBack(el);
	}
});

// The click that follows a drop must not reach the click-to-move handlers.
document.addEventListener('click', function (ev) {
	if (Drag.justDropped) {
		ev.stopPropagation();
		ev.preventDefault();
		Drag.justDropped = false;
	}
}, true);

function StartDrag() {
	Drag.active = true;
	if (UserMove.from != SQUARES.NO_SQ) {
		DeSelectSq(UserMove.from);
	}
	UserMove.to = SQUARES.NO_SQ;
	UserMove.from = ClickedSquare(Drag.startPageX, Drag.startPageY);
	ShowMoveHints(UserMove.from);

	Drag.el.style.transition = 'none';
	Drag.el.style.zIndex = 10;
	Drag.el.classList.add('dragging');
	document.body.classList.add('is-dragging');
}

// Keep the piece centred under the pointer and outline the square it is over.
function FollowPointer(ev) {
	var rect = document.getElementById('Board').getBoundingClientRect();
	var el = Drag.el;
	var dx = ev.clientX - rect.left - (el.offsetLeft + 30);
	var dy = ev.clientY - rect.top - (el.offsetTop + 30);
	el.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(1.08)';

	$('.SqDragOver').removeClass('SqDragOver');
	var idx = PointerSquareIndex(ev);
	if (idx != null) {
		$('.Square').filter(function () {
			return this.offsetLeft == idx.file * 60 && this.offsetTop == idx.row * 60;
		}).addClass('SqDragOver');
	}
}

// Display file/row (0-7) under the pointer, or null when it is off the board.
function PointerSquareIndex(ev) {
	var rect = document.getElementById('Board').getBoundingClientRect();
	var file = Math.floor((ev.clientX - rect.left) / 60);
	var row = Math.floor((ev.clientY - rect.top) / 60);
	if (file < 0 || file > 7 || row < 0 || row > 7) return null;
	return { file: file, row: row };
}

function EndDragVisuals(el) {
	$('.SqDragOver').removeClass('SqDragOver');
	el.classList.remove('dragging');
	document.body.classList.remove('is-dragging');
}

function CancelSelection() {
	if (UserMove.from != SQUARES.NO_SQ) {
		DeSelectSq(UserMove.from);
	}
	UserMove.from = SQUARES.NO_SQ;
	UserMove.to = SQUARES.NO_SQ;
	ClearMoveHints();
}

function SnapBack(el) {
	el.style.transition = 'transform 150ms ease-out';
	el.style.transform = '';
	setTimeout(function () { el.style.zIndex = ''; }, 160);
}
