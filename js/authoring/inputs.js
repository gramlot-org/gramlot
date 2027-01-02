export default {
    editingStatus: {examples: [{
        title: "Track changes to a title",
        build(pane) {
            const form = pane.div({form:true, datapath:'.record'});
            form.textbox({value:'^.title', default:'Reading list', lbl:'Title', validate_notnull:true});
            form.editingStatus();
        }
    }]},
    knob: {examples: [{
        title: "Adjust the gain",
        build(pane) {
            pane.knob({value:'^.setting', lbl:'Gain', min:0, max:100, default:35, showValue:true});
        }
    }]},
    starRating: {examples: [{
        title: "Adjust the rating",
        build(pane) {
            pane.starRating({value:'^.setting', lbl:'Rating', max:5, default:3});
        }
    }]},
    textbox: {examples: [{
        title: "Edit a title",
        build(pane) {
            pane.textbox({value:'^.title', default:'Reading list', lbl:'Title', live:true});
            pane.p('^.title');
        }
    }]},
    checkbox: {examples: [{
        title: 'Toggle a button',
        build(pane) {
            pane.checkbox({value: '^.disabled', default: true, label: 'Disable button'});
            pane.button('Continue', {disabled: '^.disabled'});
        }
    }]},
    radioButtonText: {examples: [{
        title: "Choose a delivery method",
        build(pane) {
            pane.radioButtonText({value:'^.delivery', default:'mail', values:'mail:Mail,pickup:Pickup', lbl:'Delivery'});
        }
    }]},
    textBoxArea: {examples: [{
        title: "Edit meeting notes",
        build(pane) {
            pane.textBoxArea({value:'^.notes', default:'Discuss the next edition.', lbl:'Notes', rows:3});
        }
    }]},
    passwordbox: {examples: [{
        title: "Enter a masked value",
        build(pane) {
            pane.passwordbox({value:'^.entry', lbl:'Sample password', placeholder:'Try a sample value', reveal:true});
        }
    }]},
    radioButton: {examples: [{
        title: "Select a response",
        build(pane) {
            pane.radioButton({value:'^.accept', label:'Accept', group:'response'});
            pane.radioButton({value:'^.decline', label:'Decline', group:'response'});
        }
    }]},
    colorpicker: {examples: [{
        title: "Choose a swatch",
        build(pane) {
            pane.colorpicker({value:'^.ink', default:'#266853', lbl:'Ink'});
            pane.div('Swatch', {background:'^.ink', height:'3rem', aria_label:'Selected color'});
        }
    }]},
    horizontalSlider: {examples: [{
        title: 'Adjust a number',
        build(pane) {
            pane.horizontalSlider({lbl: 'Volume', value: '^.volume', default: 40, min: 0, max: 100});
            pane.numberTextBox({lbl: 'Volume', value: '^.volume', min: 0, max: 100});
        }
    }]},
    verticalSlider: {examples: [{
        title: "Adjust the volume",
        build(pane) {
            pane.verticalSlider({value:'^.setting', lbl:'Volume', min:0, max:100, default:35, showValue:true, height:'130px'});
        }
    }]},
    numberTextBox: {examples: [{
        title: "Edit a bounded quantity",
        build(pane) {
            pane.numberTextBox({value:'^.quantity', default:4, dtype:'L', min:1, max:12, lbl:'Quantity'});
        }
    }]},
    dateTextBox: {examples: [{
        title: "Choose a date",
        build(pane) {
            pane.dateTextBox({value:'^.day', lbl:'Appointment date'});
        }
    }]},
    dateCalendar: {examples: [{
        title: "Pick a calendar day",
        build(pane) {
            pane.dateCalendar({value:'^.day', lbl:'Appointment'});
            pane.dateTextBox({value:'^.day', lbl:'Selected date'});
        }
    }]},
    timeTextBox: {examples: [{
        title: "Enter a start time",
        build(pane) {
            pane.timeTextBox({value:'^.opening', lbl:'Opening time'});
        }
    }]},
    filteringSelect: {examples: [{
        title: "Search the list of cities",
        build(pane) {
            pane.filteringSelect({value:'^.city', default:'to', values:'to:Turin,mi:Milan,ge:Genoa', lbl:'City'});
        }
    }]},
    callbackSelect: {examples: [{
        title: "Filter local cities with a page callback",
        build(pane) {
            const {binding} = pane.rootBuilder;
            if (!Object.hasOwn(binding.gramlot.logic, 'catalog_example_cities')) {
                class Cities {
                    search(node, query) {
                        const cities = [{id:'to',name:'Turin'}, {id:'ge',name:'Genoa'}, {id:'mi',name:'Milan'}];
                        const rows = cities.filter(city => '_id' in query ? city.id === query._id
                            : city.name.toLowerCase().includes((query._querystring ?? '').toLowerCase()));
                        return {rows, identifier:'id', caption:'name'};
                    }
                }
                binding.logicRegistry.register(Cities,{group:'catalog_example_cities',resource:'gramlot:inputs'});
            }
            pane.callbackSelect({value:'^.city',callback:'catalog_example_cities.search',lbl:'City'});
        }
    }]},
    comboBox: {examples: [{
        title: "Choose or enter a city",
        build(pane) {
            pane.comboBox({value:'^.city', values:'Turin,Milan,Genoa', lbl:'City'});
        }
    }]},
    remoteSelect: {examples: [{
        title: "Search places through a page endpoint",
        build(pane) {
            pane.remoteSelect({value:'^.place', select_method:'searchPlaces', lbl:'Place'});
        }
    }]},
    dbSelect: {examples: [{
        title: "Search a table provided by the page",
        build(pane) {
            pane.textbox({lbl:'Table', value:'^.table', placeholder:'package.table'});
            pane.dbSelect({value:'^.record', table:'^.table', disabled:'^.table:=!{}', lbl:'Record'});
            pane.p('Enter a table available to this page’s database selector.');
        }
    }]},
    dbComboBox: {examples: [{
        title: "Search a table provided by the page",
        build(pane) {
            pane.textbox({lbl:'Table', value:'^.table', placeholder:'package.table'});
            pane.dbComboBox({value:'^.record', table:'^.table', disabled:'^.table:=!{}', lbl:'Record'});
            pane.p('Enter a table available to this page’s database selector.');
        }
    }]},
    checkBoxText: {examples: [{
        title: "Select channels",
        build(pane) {
            pane.checkBoxText({value:'^.channels', default:'email', values:'email:Email,sms:SMS,post:Post', lbl:'Channels'});
        }
    }]},
    slider2d: {examples: [
        {title:'Move a point', build(pane) {
            pane.slider2d({lbl:'Position',point:'^.point'});
            pane.p('^.point.x'); pane.p('^.point.y');
        }},
        {title:'Return to center', build(pane) {
            pane.slider2d({lbl:'Joystick',variant:'joystick',point:'^.stick',step:0.1,returnSpeed:8,returnEasing:'ease-out'});
            pane.p('^.stick.x'); pane.p('^.stick.y');
        }}
    ]}
};
