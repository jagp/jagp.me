<!DOCTYPE html>
<html>
<head>
	<title>JAGP.ME | Hire Me</title>
	<link rel="icon" type="image/png" href="img/favicon.png">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">  
	<!-- Bootstrap -->
    <link href="bootstrap/css/bootstrap.min.css" rel="stylesheet">
    <!-- JAGP.ME profile -->
	<script src="profile.js"></script>
    <link rel="stylesheet" type="text/css" href="profile.css">
	<!-- Google analytics -->
	<script>  (function(i,s,o,g,r,a,m){i['GoogleAnalyticsObject']=r;i[r]=i[r]||function(){(i[r].q=i[r].q||[]).push(arguments)},i[r].l=1*new Date();a=s.createElement(o),  m=s.getElementsByTagName(o)[0];a.async=1;a.src=g;m.parentNode.insertBefore(a,m)})(window,document,'script','//www.google-analytics.com/analytics.js','ga'); ga('create', 'UA-23040358-1', 'jagp.me'); ga('send', 'pageview'); </script>
</head>

<body>
    <header class="container">
		<div class="row">
			<div class="col-xs-1"><div class="vertical-stripe"></div></div>
        </div>
		<div class="row">
        	<div class="col-xs-4"><h1 id="logo"><i><a href="main.html">jagp.me</a></i></h1></div>
            <div class="col-xs-7 col-xs-offset-1"><h1><small id="identity" class="first-letter-bold">Jared Ashton Gourley Parmenter</small></h1></div> 
		</div>
	</header>
    
	<div class="content container">
		<div class="row">
			<div class="col-xs-1 col-md-2 col-lg-3"></div>
			<div class="col-xs-10 col-md-8 col-lg-6"></div>    
		<div class="col-xs-1 col-md-2 col-lg-3"></div>
		</div><!--row-->
	</div><!--content container -->     
     
    <nav class="navbar navbar-inversed navbar-fixed-bottom" role="navigation">
    	<div class="navbar-header">
        	<button type="button" class="navbar-toggle" data-toggle="collapse" data-target="#profile-collapse-navbar">
            	<span class="sr-only">Toggle navigation</span>
                <span class="current-page">Contact</span> <span class="glyphicon glyphicon-plus-sign">  </span>
			</button>
            <a class="navbar-brand" href="#"></a>
		</div>
		<div class="collapse navbar-collapse" id="profile-collapse-navbar">
			<ul class="nav navbar-nav navbar-right">

				<li <?php if (stripos($_SERVER['REQUEST_URI'],'main.html') !== false) {echo 'class="active"';} ?> ><a href="main.html">Home</a></li>
				<li <?php if (stripos($_SERVER['REQUEST_URI'],'contact.html') !== false) {echo 'class="active"';} ?> ><a href="contact.html">Contact</a></li>
                <li <?php if (stripos($_SERVER['REQUEST_URI'],'hire-me.php') !== false) {echo 'class="active"';} ?> ><a href="hire-me.php">Hire Me</a></li>
				<li <?php if (stripos($_SERVER['REQUEST_URI'],'development.html') !== false) {echo 'class="active"';} ?> ><a href="development.html">Development</a></li>

			</ul><!-- Navbar Links -->
		</div> <!-- Navbar-collapse -->
	</nav><!-- Navbar -->
   
	<!-- jQuery (necessary for Bootstrap's JavaScript plugins) -->
	<script src="https://code.jquery.com/jquery.js"></script>
	<script src="bootstrap/js/bootstrap.min.js"></script>
</body>
  
</html>
