var MirrorFiles = [FILES.FILE_H, FILES.FILE_G, FILES.FILE_F, FILES.FILE_E, FILES.FILE_D, FILES.FILE_C, FILES.FILE_B, FILES.FILE_A];
var MirrorRanks = [RANKS.RANK_8, RANKS.RANK_7, RANKS.RANK_6, RANKS.RANK_5, RANKS.RANK_4, RANKS.RANK_3, RANKS.RANK_2, RANKS.RANK_1];

function MIRROR120(sq) {
	var file = MirrorFiles[FilesBrd[sq]];
	var rank = MirrorRanks[RanksBrd[sq]];
	return FR2SQ(file, rank);
}

$("#SetFen").click(function () {
	ResetStockfish();
	var fenStr = $("#fenIn").val();
	NewGame(fenStr);
	newGameAjax();
});

$('#TakeButton').click(function () {
	ResetStockfish();
	if (GameBoard.hisPly > 0) {
		TakeMove();
		GameBoard.ply = 0;
		SetInitialBoardPieces();
		$("#currentFenSpan").text(BoardToFen());
	}
});

$('#NewGameButton').click(function () {
	ResetStockfish();
	NewGame(START_FEN);
	newGameAjax();
});

function NewGame(fenStr) {
	ParseFen(fenStr);
	PrintBoard();
	SetInitialBoardPieces();
	CheckAndSet();
}

function newGameAjax() {
	console.log('new Game Ajax');
}

function ClearAllPieces() {
	$(".Piece").remove();
}

function SetInitialBoardPieces() {

	var sq;
	var sq120;
	var file, rank;
	var pce;

	ClearAllPieces();
	ClearMoveHints();
	$('.Square').removeClass('SqSelected');
	UserMove.from = SQUARES.NO_SQ;
	UserMove.to = SQUARES.NO_SQ;

	for (sq = 0; sq < 64; ++sq) {
		sq120 = SQ120(sq);
		pce = GameBoard.pieces[sq120];
		if (GameController.BoardFlipped == BOOL.TRUE) {
			sq120 = MIRROR120(sq120);
		}
		file = FilesBrd[sq120];
		rank = RanksBrd[sq120];
		if (pce >= PIECES.wP && pce <= PIECES.bK) {
			AddGUIPiece(sq120, pce);
		}
	}

	var array = [];
	$('.Square').each(function (index) {
		if ($(this).hasClass('SqStockfish')) {
			array.push(index);
			$(this).removeClass('SqStockfish');
		}
	});

	$('.Square').each(function (index) {
		if (array.includes(63 - index)) {
			$(this).addClass('SqStockfish');
		}
	})

	DrawLastMove();
}

function DeSelectSq(sq) {

	if (GameController.BoardFlipped == BOOL.TRUE) {
		sq = MIRROR120(sq);
	}

	$('.Square').each(function (index) {
		$(this).removeClass('SqStockfish');
		if (PieceIsOnSq(sq, this.offsetTop, this.offsetLeft) == BOOL.TRUE) {
			$(this).removeClass('SqSelected');
		}
	});
}

function SetSqSelected(sq) {

	if (GameController.BoardFlipped == BOOL.TRUE) {
		sq = MIRROR120(sq);
	}

	$('.Square').each(function (index) {
		if (PieceIsOnSq(sq, this.offsetTop, this.offsetLeft) == BOOL.TRUE) {
			$(this).addClass('SqSelected');
		}
	});
}

function ClickedSquare(pageX, pageY) {
	console.log('ClickedSquare() at ' + pageX + ',' + pageY);
	var position = $('#Board').offset();

	var workedX = Math.floor(position.left);
	var workedY = Math.floor(position.top);

	pageX = Math.floor(pageX);
	pageY = Math.floor(pageY);

	var file = Math.floor((pageX - workedX) / 60);
	var rank = 7 - Math.floor((pageY - workedY) / 60);

	var sq = FR2SQ(file, rank);

	if (GameController.BoardFlipped == BOOL.TRUE) {
		sq = MIRROR120(sq);
	}

	console.log('Clicked sq:' + PrSq(sq));

	SetSqSelected(sq);

	return sq;
}

$(document).on('click', '.Piece', function (e) {
	console.log('Piece Click');

	if (UserMove.from == SQUARES.NO_SQ) {
		UserMove.from = ClickedSquare(e.pageX, e.pageY);
		ShowMoveHints(UserMove.from);
	} else {
		UserMove.to = ClickedSquare(e.pageX, e.pageY);
	}

	MakeUserMove();

});

$(document).on('click', '.Square', function (e) {
	console.log('Square Click');
	if (UserMove.from != SQUARES.NO_SQ) {
		UserMove.to = ClickedSquare(e.pageX, e.pageY);
		MakeUserMove();
	}

});

// noReselect: set by drag-and-drop, where dropping on another own piece just cancels.
function MakeUserMove(noReselect) {

	if (UserMove.from != SQUARES.NO_SQ && UserMove.to != SQUARES.NO_SQ) {

		console.log("User Move:" + PrSq(UserMove.from) + PrSq(UserMove.to));

		var parsed = ParseMove(UserMove.from, UserMove.to);
		ClearMoveHints();

		if (parsed == NOMOVE && !noReselect && UserMove.to != UserMove.from &&
			PieceCol[GameBoard.pieces[UserMove.to]] == GameBoard.side) {
			// clicked another of your own pieces: select it instead
			DeSelectSq(UserMove.from);
			UserMove.from = UserMove.to;
			UserMove.to = SQUARES.NO_SQ;
			ShowMoveHints(UserMove.from);
			return;
		}

		if (parsed != NOMOVE && GameController.GameOver == BOOL.FALSE) {
			MakeMove(parsed);
			PrintBoard();
			MoveGUIPiece(parsed);
			CheckAndSet();
			PreSearch();
		}

		DeSelectSq(UserMove.from);
		DeSelectSq(UserMove.to);

		UserMove.from = SQUARES.NO_SQ;
		UserMove.to = SQUARES.NO_SQ;
	}

}

// Legal destinations for the piece on `from` (board squares, not flipped).
function LegalTargets(from) {
	var targets = [];
	if (from == SQUARES.NO_SQ) return targets;
	GenerateMoves();
	for (var i = GameBoard.moveListStart[GameBoard.ply]; i < GameBoard.moveListStart[GameBoard.ply + 1]; ++i) {
		var move = GameBoard.moveList[i];
		if (FROMSQ(move) != from) continue;
		if (MakeMove(move) == BOOL.FALSE) continue; // MakeMove undoes illegal moves itself
		TakeMove();
		targets.push({ sq: TOSQ(move), capture: (move & MFLAGCAP) != 0 });
	}
	return targets;
}

// The .Square element shown at display square `sq` (already mirrored if flipped).
function GUISquare(sq) {
	return $('.Square').filter(function () {
		return PieceIsOnSq(sq, this.offsetTop, this.offsetLeft) == BOOL.TRUE;
	});
}

function ShowMoveHints(from) {
	ClearMoveHints();
	if (GameController.GameOver == BOOL.TRUE) return;
	LegalTargets(from).forEach(function (t) {
		var sq = GameController.BoardFlipped == BOOL.TRUE ? MIRROR120(t.sq) : t.sq;
		GUISquare(sq).addClass(t.capture ? 'SqCaptureHint' : 'SqMoveHint');
	});
}

function ClearMoveHints() {
	$('.Square').removeClass('SqMoveHint SqCaptureHint');
}

function PieceIsOnSq(sq, top, left) {

	if ((RanksBrd[sq] == 7 - Math.round(top / 60)) &&
		FilesBrd[sq] == Math.round(left / 60)) {
		return BOOL.TRUE;
	}

	return BOOL.FALSE;

}

function RemoveGUIPiece(sq) {

	$('.Piece').each(function (index) {
		if (PieceIsOnSq(sq, this.offsetTop, this.offsetLeft) == BOOL.TRUE) {
			$(this).remove();
		}
	});

}

function AddGUIPiece(sq, pce) {

	var file = FilesBrd[sq];
	var rank = RanksBrd[sq];
	var rankName = "rank" + (rank + 1);
	var fileName = "file" + (file + 1);
	var pieceFileName = "images/" + SideChar[PieceCol[pce]] + PceChar[pce].toUpperCase() + ".png";
	var imageString = "<image src=\"" + pieceFileName + "\" class=\"Piece " + rankName + " " + fileName + "\"/>";
	$("#Board").append(imageString);
}

function MoveGUIPiece(move) {

	var from = FROMSQ(move);
	var to = TOSQ(move);

	var flippedFrom = from;
	var flippedTo = to;
	var epWhite = -10;
	var epBlack = 10;

	if (GameController.BoardFlipped == BOOL.TRUE) {
		flippedFrom = MIRROR120(from);
		flippedTo = MIRROR120(to);
		epWhite = 10;
		epBlack = -10;
	}

	if (move & MFLAGEP) {
		var epRemove;
		if (GameBoard.side == COLOURS.BLACK) {
			epRemove = flippedTo + epWhite;
		} else {
			epRemove = flippedTo + epBlack;
		}
		RemoveGUIPiece(epRemove);
	} else if (CAPTURED(move)) {
		RemoveGUIPiece(flippedTo);
	}

	var file = FilesBrd[flippedTo];
	var rank = RanksBrd[flippedTo];
	var rankName = "rank" + (rank + 1);
	var fileName = "file" + (file + 1);

	$('.Piece').each(function (index) {
		if (PieceIsOnSq(flippedFrom, this.offsetTop, this.offsetLeft) == BOOL.TRUE) {
			var fromTop = this.offsetTop;
			var fromLeft = this.offsetLeft;
			$(this).removeClass();
			$(this).addClass("Piece " + rankName + " " + fileName);
			SlideGUIPiece(this, fromTop, fromLeft);
		}
	});

	DrawLastMove();

	if (move & MFLAGCA) {
		if (GameController.BoardFlipped == BOOL.TRUE) {
			switch (to) {
				case SQUARES.G1: RemoveGUIPiece(MIRROR120(SQUARES.H1)); AddGUIPiece(MIRROR120(SQUARES.F1), PIECES.wR); break;
				case SQUARES.C1: RemoveGUIPiece(MIRROR120(SQUARES.A1)); AddGUIPiece(MIRROR120(SQUARES.D1), PIECES.wR); break;
				case SQUARES.G8: RemoveGUIPiece(MIRROR120(SQUARES.H8)); AddGUIPiece(MIRROR120(SQUARES.F8), PIECES.bR); break;
				case SQUARES.C8: RemoveGUIPiece(MIRROR120(SQUARES.A8)); AddGUIPiece(MIRROR120(SQUARES.D8), PIECES.bR); break;
			}
		} else {
			switch (to) {
				case SQUARES.G1: RemoveGUIPiece(SQUARES.H1); AddGUIPiece(SQUARES.F1, PIECES.wR); break;
				case SQUARES.C1: RemoveGUIPiece(SQUARES.A1); AddGUIPiece(SQUARES.D1, PIECES.wR); break;
				case SQUARES.G8: RemoveGUIPiece(SQUARES.H8); AddGUIPiece(SQUARES.F8, PIECES.bR); break;
				case SQUARES.C8: RemoveGUIPiece(SQUARES.A8); AddGUIPiece(SQUARES.D8, PIECES.bR); break;
			}
		}
	}
	var prom = PROMOTED(move);
	console.log("PromPce:" + prom);
	if (prom != PIECES.EMPTY) {
		console.log("prom removing from " + PrSq(flippedTo));
		RemoveGUIPiece(flippedTo);
		AddGUIPiece(flippedTo, prom);
	}

}

// Animate a piece from its old spot to its new one. Its real top/left are already final,
// so square lookups by offsetTop/offsetLeft stay correct while it slides.
var SkipSlide = false; // set by drag.js while it drops a piece

function SlideGUIPiece(el, fromTop, fromLeft) {
	if (SkipSlide) return;
	var dx = fromLeft - el.offsetLeft;
	var dy = fromTop - el.offsetTop;
	el.style.transition = 'none';
	el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
	el.style.zIndex = 2;
	void el.offsetWidth; // apply the start position before transitioning
	el.style.transition = 'transform 180ms cubic-bezier(.2, .8, .2, 1)';
	el.style.transform = '';
	setTimeout(function () { el.style.zIndex = ''; }, 200);
}

// Highlight the last move played, read from the game history so it survives flips
// and take-backs, and clears itself on a new game or FEN.
function DrawLastMove() {
	$('.Square').removeClass('SqLastMove');
	if (GameBoard.hisPly == 0) return;
	var move = GameBoard.history[GameBoard.hisPly - 1].move;
	var from = FROMSQ(move);
	var to = TOSQ(move);
	if (GameController.BoardFlipped == BOOL.TRUE) {
		from = MIRROR120(from);
		to = MIRROR120(to);
	}
	$('.Square').each(function () {
		if (PieceIsOnSq(from, this.offsetTop, this.offsetLeft) == BOOL.TRUE ||
			PieceIsOnSq(to, this.offsetTop, this.offsetLeft) == BOOL.TRUE) {
			$(this).addClass('SqLastMove');
		}
	});
}

function DrawMaterial() {

	if (GameBoard.pceNum[PIECES.wP] != 0 || GameBoard.pceNum[PIECES.bP] != 0) return BOOL.FALSE;
	if (GameBoard.pceNum[PIECES.wQ] != 0 || GameBoard.pceNum[PIECES.bQ] != 0 ||
		GameBoard.pceNum[PIECES.wR] != 0 || GameBoard.pceNum[PIECES.bR] != 0) return BOOL.FALSE;
	if (GameBoard.pceNum[PIECES.wB] > 1 || GameBoard.pceNum[PIECES.bB] > 1) { return BOOL.FALSE; }
	if (GameBoard.pceNum[PIECES.wN] > 1 || GameBoard.pceNum[PIECES.bN] > 1) { return BOOL.FALSE; }

	if (GameBoard.pceNum[PIECES.wN] != 0 && GameBoard.pceNum[PIECES.wB] != 0) { return BOOL.FALSE; }
	if (GameBoard.pceNum[PIECES.bN] != 0 && GameBoard.pceNum[PIECES.bB] != 0) { return BOOL.FALSE; }

	return BOOL.TRUE;
}

function ThreeFoldRep() {
	var i = 0, r = 0;

	for (i = 0; i < GameBoard.hisPly; ++i) {
		if (GameBoard.history[i].posKey == GameBoard.posKey) {
			r++;
		}
	}
	return r;
}

function CheckResult() {
	if (GameBoard.fiftyMove >= 100) {
		$("#GameStatus").text("Draw · fifty-move rule");
		return BOOL.TRUE;
	}

	if (ThreeFoldRep() >= 2) {
		$("#GameStatus").text("Draw · threefold repetition");
		return BOOL.TRUE;
	}

	if (DrawMaterial() == BOOL.TRUE) {
		$("#GameStatus").text("Draw · insufficient material");
		return BOOL.TRUE;
	}

	GenerateMoves();

	var MoveNum = 0;
	var found = 0;

	for (MoveNum = GameBoard.moveListStart[GameBoard.ply]; MoveNum < GameBoard.moveListStart[GameBoard.ply + 1]; ++MoveNum) {

		if (MakeMove(GameBoard.moveList[MoveNum]) == BOOL.FALSE) {
			continue;
		}
		found++;
		TakeMove();
		break;
	}

	$("#currentFenSpan").text(BoardToFen());

	if (found != 0) return BOOL.FALSE;

	var InCheck = SqAttacked(GameBoard.pList[PCEINDEX(Kings[GameBoard.side], 0)], GameBoard.side ^ 1);

	if (InCheck == BOOL.TRUE) {
		if (GameBoard.side == COLOURS.WHITE) {
			$("#GameStatus").text("Checkmate · Black wins");
			return BOOL.TRUE;
		} else {
			$("#GameStatus").text("Checkmate · White wins");
			return BOOL.TRUE;
		}
	} else {
		$("#GameStatus").text("Draw · stalemate"); return BOOL.TRUE;
	}
}

function CheckAndSet() {
	if (CheckResult() == BOOL.TRUE) {
		GameController.GameOver = BOOL.TRUE;
		GameController.GameSaved = BOOL.TRUE; // save the game here
	} else {
		GameController.GameOver = BOOL.FALSE;
		$("#GameStatus").text('');
	}
	$("#currentFenSpan").text(BoardToFen());
}

function PreSearch() {
	if (GameController.GameOver == BOOL.FALSE) {
		SearchController.thinking = BOOL.TRUE;
		$('#ThinkingImageDiv').append('<image src="images/think3.png" id="ThinkingPng"/>');
		$('#EngineStatusText').text('Engine is thinking…');
		setTimeout(function () { StartSearch(); }, 200);
	}
}

$('#SearchButton').click(function () {
	ResetStockfish();
	GameController.PlayerSide = GameController.side ^ 1;
	PreSearch();
});

function StartSearch() {
	var radioButtons = document.getElementsByName("Engine");
	var value;
	for (var i = 0; i < radioButtons.length; i++) {
		if (radioButtons[i].checked == true) {
			value = radioButtons[i].value;
		}
	}
	if (value == "Default") {
		SearchController.depth = MAXDEPTH;
		var tt = $('#ThinkTimeChoice').val();

		SearchController.time = parseInt(tt) * 1000;
		SearchPosition();

		MakeMove(SearchController.best);
		MoveGUIPiece(SearchController.best);
		$('#ThinkingPng').remove();
		$('#EngineStatusText').text('Ready');
		CheckAndSet();
	}
	else {
		var fenString = BoardToFen();
		var tt = $('#ThinkTimeChoice').val();
		stockfish.postMessage("position fen " + fenString);
		stockfish.postMessage("go movetime " + parseInt(tt) * 1000);
		stockfish.onmessage = function (event) {
			var result = event.data ? event.data : event;
			console.log(result);
			$('#StockfishResult').text(result);
			var words = result.split(' ');
			if (words != null && words != "" && words[0] == "bestmove") {
				//bestmove g8f8 ponder d4c5
				var move = ParseMove(SqFromAlg(words[1][0] + words[1][1]), (SqFromAlg(words[1][2] + words[1][3])));
				if (move != 0) {
					MakeMove(move);
					MoveGUIPiece(move);
					$('#ThinkingPng').remove();
					$('#EngineStatusText').text('Ready');
					CheckAndSet();
					$("#BestOut").text("Best Move: " + PrMove(move));
				}
			} else if (words != null && words != "" && words[0] == "info") {
				//info depth 44 seldepth 15 multipv 1 score mate/cp -7/30 (upperbound) nodes 1473334
				$("#OrderingOut").text("Ordering: ");
				$("#DepthOut").text("Depth: " + words[2]);
				var scoreValue = words[8] == "mate" ? "Mate In " + words[9] + " moves" : (words[9] / 100).toFixed(2);
				var scoreText = "Score: " + scoreValue;
				$("#ScoreOut").text(scoreText);
				var nodesValue = words[10] == "nodes" ? words[11] : words[12];
				var nodesText = "Nodes: " + nodesValue;
				$("#NodesOut").text(nodesText);
				$("#TimeOut").text("Time: " + parseInt(tt).toFixed(1) + "s");
			}
		};
	}
}

$("#FlipButton").click(function () {
	GameController.BoardFlipped ^= 1;
	$('#BoardFrame').toggleClass('flipped', GameController.BoardFlipped == BOOL.TRUE);
	console.log("Flipped:" + GameController.BoardFlipped);
	SetInitialBoardPieces();
});

$('#StockfishSearch').click(function () {
	ResetStockfish();
	console.log("called stockfish search");
	var fenString = BoardToFen();
	var depth = $('#StockfishDepth').val();
	stockfish.postMessage("position fen " + fenString);
	stockfish.postMessage("go depth " + depth);
	stockfish.onmessage = function (event) {
		var result = event.data ? event.data : event;
		console.log(result);
		$('#StockfishResult').text(result);
		var words = result.split(' ');
		SetSqStockfish(SqFromAlg(words[1][0] + words[1][1]));
		SetSqStockfish(SqFromAlg(words[1][2] + words[1][3]));
	};
});

function SetSqStockfish(sq) {

	if (GameController.BoardFlipped == BOOL.TRUE) {
		sq = MIRROR120(sq);
	}

	$('.Square').each(function (index) {
		if (PieceIsOnSq(sq, this.offsetTop, this.offsetLeft) == BOOL.TRUE) {
			$(this).addClass('SqStockfish');
		}
	});
}

function ResetStockfish() {
	$('.Square').each(function (index) {
		$(this).removeClass('SqStockfish');
	});
}