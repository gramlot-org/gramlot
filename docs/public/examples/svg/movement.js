export class Logic {
    selectNode(node) {
        node.setRelativeData('.selected', node.getAttr('moveId'));
    }

    hoverNode(node) {
        node.setRelativeData('.hovered', node.getAttr('moveId'));
    }

    leaveNode(node) {
        node.setRelativeData('.hovered', null);
    }

    doubleClickNode(node) {
        node.setRelativeData('.doubleClicked', node.getAttr('moveId'));
    }
}
